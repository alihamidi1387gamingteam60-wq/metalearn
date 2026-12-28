import {randomUUID} from 'node:crypto';
import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import type {PodcastCreateInput,StoredPodcastMedia} from '../services/podcast-create-service.js';

/** Must run under the caller's locked transaction; throws if any target is no longer public. */
export async function insertPodcast(conn:PoolConnection,authorId:string,owner:boolean,input:PodcastCreateInput,media:StoredPodcastMedia) {
  const id=randomUUID();
  const revisionId=await insertPodcastRevision(conn,id,input,media,async()=>{await conn.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?)',[id,authorId])});
  if(owner)await conn.execute('INSERT INTO podcast_publications (podcast_id,revision_id,published_by) VALUES (?,?,?)',[id,revisionId,authorId]);
  else await conn.execute("INSERT INTO podcast_working_copies (podcast_id,revision_id,status,submitted_at,submitted_by) VALUES (?,?,'pending',CURRENT_TIMESTAMP(3),?)",[id,revisionId,authorId]);
  return {id,revisionId,status:owner?'published' as const:'pending' as const};
}

/** Shared immutable revision writer; caller owns transaction and target authorization. */
export async function insertPodcastRevision(conn:PoolConnection,id:string,input:PodcastCreateInput,media:StoredPodcastMedia,beforeInsert?:()=>Promise<void>) {
  if(input.related.some(relatedId=>relatedId.toLowerCase()===id.toLowerCase()))throw new RelatedPodcastUnavailable();
  for(const relatedId of [...input.related].sort()) {
    const [rows]=await conn.execute<RowDataPacket[]>('SELECT podcast_id FROM podcast_publications WHERE podcast_id=? FOR UPDATE',[relatedId]);
    if(rows.length!==1)throw new RelatedPodcastUnavailable();
  }
  await beforeInsert?.();
  const revisionId=randomUUID();
  await conn.execute('INSERT INTO podcast_revisions (id,podcast_id,title,description,cover_key,audio_key,audio_format,audio_bytes,audio_duration_ms) VALUES (?,?,?,?,?,?,?,?,?)',
    [revisionId,id,input.title,input.description||null,media.coverKey,media.audioKey,media.audioFormat,media.audioBytes,media.audioDurationMs??null]);
  for(const name of input.tags) {
    const key=Buffer.from(name.toLowerCase(),'utf8');
    const [rows]=await conn.execute<RowDataPacket[]>('SELECT id FROM podcast_tags WHERE normalized_key=? FOR UPDATE',[key]);
    const tagId=rows.length?String(rows[0].id):randomUUID();
    if(!rows.length)await conn.execute('INSERT INTO podcast_tags (id,name,normalized_key) VALUES (?,?,?)',[tagId,name,key]);
    await conn.execute('INSERT INTO podcast_revision_tags (revision_id,tag_id) VALUES (?,?)',[revisionId,tagId]);
  }
  for(const [index,relatedId] of input.related.entries()) await conn.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[revisionId,id,index+1,relatedId]);
  return revisionId;
}
export class RelatedPodcastUnavailable extends Error {}
