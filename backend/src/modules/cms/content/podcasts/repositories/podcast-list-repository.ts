import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {parsePodcastCursor} from '../support/podcast-list-cursor.js';

export type PodcastView = 'mine'|'working'|'queue'|'all'|'related';
export type PodcastListItem = { id:string; title:string; authorName:string; isOwn:boolean; status:string; feedback:string|null; isEdit:boolean };
interface ItemRow extends RowDataPacket { id:string; title:string; authorName:string; authorId:string; status:string; feedback:string|null; isEdit:number; sortCreated:string }

/** Only selected revision metadata is returned: never storage keys, unpublished revisions or contacts. */
export async function listPodcastMetadata(conn:PoolConnection, view:PodcastView, userId:string, after:string|null, query='') {
  const working = view === 'working' || view === 'queue';
  // Pending revisions are created at submission in both workflows. Use their shared
  // database timestamp: older submitted_at values can mix session-local time and UTC.
  const sortTime = working ? 'r.created_at' : 'p.created_at';
  const revisionJoin = working
    ? 'JOIN podcast_working_copies w ON w.podcast_id=p.id JOIN podcast_revisions r ON r.id=w.revision_id AND r.podcast_id=p.id'
    : 'JOIN podcast_publications pub ON pub.podcast_id=p.id JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id';
  const scope = view === 'mine' ? 'p.author_id=?' : view === 'working' ? "(p.author_id=? OR (w.submitted_by=? AND w.status='pending')) AND w.status IN ('draft','pending','changes_requested')" : view === 'queue' ? "p.author_id<>? AND (w.submitted_by IS NULL OR w.submitted_by<>?) AND w.status='pending'" : '1=1';
  const values: (string|null|number)[] = view === 'all' || view === 'related' ? [] : [userId];
  if(working)values.push(userId);
  const search=query ? `%${query.replace(/[=%_]/g,'=$&')}%` : null;
  if(search)values.push(search,search);
  const cursor=after?parsePodcastCursor(after):null;if(after&&!cursor)throw new Error('Invalid podcast cursor');
  if(cursor)values.push(cursor.createdAt,cursor.createdAt,cursor.id);
  values.push(8);
  const [rows] = await conn.query<ItemRow[]>(`SELECT p.id, p.author_id AS authorId, r.title, u.display_name AS authorName, DATE_FORMAT(${sortTime}, '%Y-%m-%d %H:%i:%s.%f') AS sortCreated,
    ${working ? 'w.status' : "'published'"} AS status, ${view === 'working' ? 'w.feedback' : 'NULL'} AS feedback, ${working ? 'EXISTS(SELECT 1 FROM podcast_publications existing WHERE existing.podcast_id=p.id)' : '0'} AS isEdit
    FROM podcasts p ${revisionJoin} JOIN users u ON u.id=p.author_id
    WHERE ${scope} ${search ? "AND (r.title LIKE ? ESCAPE '=' OR r.description LIKE ? ESCAPE '=')" : ''} ${cursor ? `AND (${sortTime} < ? OR (${sortTime} = ? AND p.id < ?))` : ''} ORDER BY ${sortTime} DESC, p.id DESC LIMIT ?`,values);
  const page=rows.slice(0,7);
  return {items:page.map(({id,title,authorId,authorName,status,feedback,isEdit})=>({id,title,authorName,status,feedback,isEdit:!!isEdit,isOwn:authorId===userId})),nextCursor:rows.length>7?`${page[page.length-1].sortCreated}~${page[page.length-1].id}`:null};
}

/** Aggregate public publications only; private working copies never affect this number. */
export async function countPublicPodcasts(conn:PoolConnection):Promise<number> {
  const [rows]=await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM podcast_publications');
  return Number(rows[0].total);
}
