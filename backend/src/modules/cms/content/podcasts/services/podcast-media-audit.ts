import {constants} from 'node:fs';
import {lstat,open,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import type {Pool,RowDataPacket} from 'mysql2/promise';

interface AudioRow extends RowDataPacket {podcastId:string;revisionId:string;title:string;audioKey:string|null;audioFormat:string|null;audioBytes:number|null;isPublished:number|null;isPending:number|null}
export type AudioStatus='ok'|'missing'|'invalid-metadata'|'not-a-file'|'empty'|'size-mismatch'|'unreadable';
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const filenamePattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:mp3|m4a)$/;
type AudioMetadata=Pick<AudioRow,'audioKey'|'audioFormat'|'audioBytes'>;
function filename(row:AudioMetadata):string|null {
  return row.audioKey&&keyPattern.test(row.audioKey)&&(row.audioFormat==='mp3'||row.audioFormat==='m4a')?`${row.audioKey}.${row.audioFormat}`:null;
}
export async function inspectPodcastAudio(dir:string,row:AudioMetadata):Promise<AudioStatus> {
  const name=filename(row),expected=Number(row.audioBytes);
  if(!name||row.audioBytes==null||!Number.isSafeInteger(expected)||expected<=0||expected>100*1024*1024)return 'invalid-metadata';
  let file;
  try {
    const path=join(dir,name);const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink())return 'not-a-file';
    file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
    const info=await file.stat();
    if(!info.isFile())return 'not-a-file';
    if(info.size===0)return 'empty';
    return info.size===expected?'ok':'size-mismatch';
  }catch(error){return (error as NodeJS.ErrnoException).code==='ENOENT'?'missing':'unreadable'}
  finally{await file?.close()}
}
/** Read-only inventory. Never deletes, moves, repairs or exposes an HTTP endpoint. */
export async function auditPodcastAudio(pool:Pick<Pool,'query'>,directory:string) {
  // A single SELECT keeps state and keys from the same database snapshot.
  const [rows]=await pool.query<AudioRow[]>(`SELECT r.podcast_id AS podcastId,r.id AS revisionId,r.title,r.audio_key AS audioKey,r.audio_format AS audioFormat,r.audio_bytes AS audioBytes,
    (pub.revision_id=r.id) AS isPublished,(w.revision_id=r.id AND w.status='pending') AS isPending
    FROM podcast_revisions r LEFT JOIN podcast_publications pub ON pub.podcast_id=r.podcast_id
    LEFT JOIN podcast_working_copies w ON w.podcast_id=r.podcast_id`);
  const audioDir=join(directory,'audio');
  let directoryExists=true;let names:string[]=[];
  try {names=await readdir(audioDir)}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')directoryExists=false;else throw error}
  const referenced=new Set(rows.map(filename).filter((name):name is string=>name!==null));
  const active=rows.filter(row=>!!row.isPublished||!!row.isPending);
  type Checked={podcastId:string;revisionId:string;title:string;states:string[];file:string|null;status:AudioStatus};
  const checked:Checked[]=new Array(active.length);let next=0;
  // Bound concurrent open descriptors; the inventory may contain many recordings.
  await Promise.all(Array.from({length:Math.min(16,active.length)},async()=>{
    for(;;){const index=next++;if(index>=active.length)return;const row=active[index];checked[index]={podcastId:row.podcastId,revisionId:row.revisionId,title:row.title,states:[...(row.isPublished?['published']:[]),...(row.isPending?['pending']:[])],file:filename(row),status:await inspectPodcastAudio(audioDir,row)}}
  }));
  const activeNames=checked.map(row=>row.file).filter((name):name is string=>name!==null);
  const counts:Record<AudioStatus,number>={ok:0,missing:0,'invalid-metadata':0,'not-a-file':0,empty:0,'size-mismatch':0,unreadable:0};
  for(const item of checked)counts[item.status]++;
  const validNames=names.filter(name=>filenamePattern.test(name));
  return {
    audioDirectory:audioDir,directoryExists,
    publishedRevisions:active.filter(row=>!!row.isPublished).length,pendingRevisions:active.filter(row=>!!row.isPending).length,
    activeRevisions:active.length,uniqueActiveFiles:new Set(activeNames).size,sharedActiveReferences:activeNames.length-new Set(activeNames).size,
    statusCounts:counts,matchingFileNamesOnDisk:validNames.length,unreferencedFileNames:validNames.filter(name=>!referenced.has(name)).length,
    otherDirectoryEntries:names.length-validNames.length,
    details:checked
  };
}

/** Validate that a referenced cover is a readable regular WebP file without following links. */
export async function inspectPodcastCover(dir:string,key:unknown):Promise<boolean> {
  if(typeof key!=='string'||!keyPattern.test(key))return false;
  let file;
  try {
    const path=join(dir,`${key}.webp`),before=await lstat(path);if(!before.isFile()||before.isSymbolicLink())return false;
    file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);const info=await file.stat();if(!info.isFile()||info.size<12)return false;
    const header=Buffer.alloc(12);const {bytesRead}=await file.read(header,0,12,0);
    return bytesRead===12&&header.toString('ascii',0,4)==='RIFF'&&header.toString('ascii',8,12)==='WEBP';
  }catch{return false}finally{await file?.close()}
}
