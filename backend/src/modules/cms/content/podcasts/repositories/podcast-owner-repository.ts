import type {PoolConnection,RowDataPacket} from 'mysql2/promise';
import {deletePodcastCommentTrees} from '../../../../comments/repositories/comment-deletion.js';

export interface OwnerPodcastRow extends RowDataPacket {id:string;title:string;description:string|null;authorId:string;authorName:string;submitterId:string|null;publisherId:string|null;publisherName:string|null;status:string;feedback:string|null;revisionId:string;publishedAt:Date|null;audioFormat:string|null;audioBytes:number|null}
export async function ownerPodcast(conn:PoolConnection,id:string,lock=false,working=false) {
  const [rows]=await conn.execute<OwnerPodcastRow[]>(`SELECT p.id,r.id AS revisionId,r.title,r.description,p.author_id AS authorId,a.display_name AS authorName,
    pub.published_by AS publisherId,publisher.display_name AS publisherName,pub.published_at AS publishedAt,r.audio_format AS audioFormat,r.audio_bytes AS audioBytes,
    ${working ? "CASE WHEN w.podcast_id IS NOT NULL THEN w.status ELSE 'published' END" : "CASE WHEN pub.podcast_id IS NOT NULL THEN 'published' ELSE w.status END"} AS status,w.feedback,w.submitted_by AS submitterId
    FROM podcasts p LEFT JOIN podcast_publications pub ON pub.podcast_id=p.id
    LEFT JOIN podcast_working_copies w ON w.podcast_id=p.id
    JOIN podcast_revisions r ON r.id=${working?'COALESCE(w.revision_id,pub.revision_id)':'COALESCE(pub.revision_id,w.revision_id)'} AND r.podcast_id=p.id
    JOIN users a ON a.id=p.author_id LEFT JOIN users publisher ON publisher.id=pub.published_by
    WHERE p.id=?${lock?' FOR UPDATE':''}`,[id]);
  return rows[0]??null;
}
export async function ownerPodcastDetail(conn:PoolConnection,id:string,working=false) {
  const item=await ownerPodcast(conn,id,false,working);if(!item)return null;
  const [tags]=await conn.execute<RowDataPacket[]>('SELECT t.name FROM podcast_revision_tags rt JOIN podcast_tags t ON t.id=rt.tag_id WHERE rt.revision_id=? ORDER BY t.name',[item.revisionId]);
  const [related]=await conn.execute<RowDataPacket[]>(`SELECT p.id,r.title,u.display_name AS authorName FROM podcast_related rel JOIN podcast_publications pub ON pub.podcast_id=rel.related_podcast_id JOIN podcasts p ON p.id=pub.podcast_id JOIN users u ON u.id=p.author_id JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id WHERE rel.revision_id=? ORDER BY rel.position`,[item.revisionId]);
  const {revisionId:_,submitterId:__,...safe}=item;return {...safe,tags:tags.map(t=>t.name),related:related.map(({id,title,authorName})=>({id,title,authorName}))};
}
export interface MediaRow extends RowDataPacket {audioKey:string|null;audioFormat:'mp3'|'m4a'|null;coverKey:string|null}
export async function deletePodcastRows(conn:PoolConnection,id:string) {
  await deletePodcastCommentTrees(conn,id);
  const [media]=await conn.execute<MediaRow[]>('SELECT audio_key AS audioKey,audio_format AS audioFormat,cover_key AS coverKey FROM podcast_revisions WHERE podcast_id=? FOR UPDATE',[id]);
  const [tags]=await conn.execute<RowDataPacket[]>('SELECT DISTINCT rt.tag_id AS id FROM podcast_revision_tags rt JOIN podcast_revisions r ON r.id=rt.revision_id WHERE r.podcast_id=?',[id]);
  // Incoming links are removed too, as explicitly requested by the owner.
  await conn.execute('DELETE FROM podcast_related WHERE podcast_id=? OR related_podcast_id=?',[id,id]);
  await conn.execute('DELETE rt FROM podcast_revision_tags rt JOIN podcast_revisions r ON r.id=rt.revision_id WHERE r.podcast_id=?',[id]);
  await conn.execute('DELETE FROM podcast_working_copies WHERE podcast_id=?',[id]);
  await conn.execute('DELETE FROM podcast_publications WHERE podcast_id=?',[id]);
  await conn.execute('DELETE FROM podcast_revisions WHERE podcast_id=?',[id]);
  for(const tag of tags)await conn.execute('DELETE FROM podcast_tags WHERE id=? AND NOT EXISTS (SELECT 1 FROM podcast_revision_tags WHERE tag_id=?)',[tag.id,tag.id]);
  await conn.execute('DELETE FROM podcasts WHERE id=?',[id]);
  return media;
}

/** Delete a locked unpublished revision, retaining the podcast and its public revision.
 * Caller must hold the podcast/working/publication locks and journal media before commit. */
export async function deleteWorkingPodcastRevision(conn:PoolConnection,podcastId:string,revisionId:string):Promise<MediaRow[]> {
  const [published]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_publications WHERE podcast_id=? FOR UPDATE',[podcastId]);
  if(published.length!==1||published[0].revisionId===revisionId)throw new Error('Cannot delete published or unowned working revision');
  const [media]=await conn.execute<MediaRow[]>('SELECT audio_key AS audioKey,audio_format AS audioFormat,cover_key AS coverKey FROM podcast_revisions WHERE id=? AND podcast_id=? FOR UPDATE',[revisionId,podcastId]);
  if(media.length!==1)throw new Error('Working revision unavailable');
  const [tags]=await conn.execute<RowDataPacket[]>('SELECT tag_id AS id FROM podcast_revision_tags WHERE revision_id=?',[revisionId]);
  await conn.execute('DELETE FROM podcast_related WHERE revision_id=?',[revisionId]);
  await conn.execute('DELETE FROM podcast_revision_tags WHERE revision_id=?',[revisionId]);
  await conn.execute('DELETE FROM podcast_working_copies WHERE podcast_id=? AND revision_id=?',[podcastId,revisionId]);
  await conn.execute('DELETE FROM podcast_revisions WHERE id=? AND podcast_id=?',[revisionId,podcastId]);
  for(const tag of tags)await conn.execute('DELETE FROM podcast_tags WHERE id=? AND NOT EXISTS (SELECT 1 FROM podcast_revision_tags WHERE tag_id=?)',[tag.id,tag.id]);
  return media;
}
