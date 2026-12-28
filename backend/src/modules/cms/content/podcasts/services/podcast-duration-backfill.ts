import {join} from 'node:path';
import type {Pool,RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {inspectPodcastAudioMetadata} from './podcast-audio-validation.js';

const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** Bounded, resumable scan. A conditional update avoids overwriting concurrent changes. */
export async function backfillPodcastDurations(pool:Pool,directory:string,apply:boolean) {
 let cursor='',scanned=0,updated=0,failed=0,changed=0;
 for(;;){
  const [rows]=await pool.execute<RowDataPacket[]>(`SELECT id,audio_key AS audioKey,audio_format AS audioFormat FROM podcast_revisions
    WHERE audio_duration_ms IS NULL AND audio_key IS NOT NULL AND id>? ORDER BY id LIMIT 100`,[cursor]);
  if(!rows.length)break;
  for(const row of rows){
   cursor=String(row.id);scanned++;
   try{
    if(typeof row.audioKey!=='string'||!keyPattern.test(row.audioKey)||!['mp3','m4a'].includes(row.audioFormat))throw Error('Invalid audio reference');
    const metadata=await inspectPodcastAudioMetadata(join(directory,'audio',`${row.audioKey}.${row.audioFormat}`));
    if(metadata.format!==row.audioFormat)throw Error('Audio format mismatch');
    if(apply){
     const [result]=await pool.execute<ResultSetHeader>('UPDATE podcast_revisions SET audio_duration_ms=? WHERE id=? AND audio_key=? AND audio_format=? AND audio_duration_ms IS NULL',[metadata.durationMs,row.id,row.audioKey,row.audioFormat]);
     if(result.affectedRows===1)updated++;else changed++;
    } else updated++;
   }catch{failed++}
  }
 }
 return {mode:apply?'apply':'dry-run',scanned,processed:updated,failed,changed};
}
