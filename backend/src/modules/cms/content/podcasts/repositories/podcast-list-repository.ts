import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

export type PodcastView = 'mine'|'working'|'queue'|'all'|'related';
export type PodcastListItem = { id:string; title:string; authorName:string; status:string; feedback:string|null };
interface ItemRow extends RowDataPacket { id:string; title:string; authorName:string; status:string; feedback:string|null }

/** Only selected revision metadata is returned: never storage keys, unpublished revisions or contacts. */
export async function listPodcastMetadata(conn:PoolConnection, view:PodcastView, userId:string, after:string|null, query='') {
  const working = view === 'working' || view === 'queue';
  const revisionJoin = working
    ? 'JOIN podcast_working_copies w ON w.podcast_id=p.id JOIN podcast_revisions r ON r.id=w.revision_id AND r.podcast_id=p.id'
    : 'JOIN podcast_publications pub ON pub.podcast_id=p.id JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id';
  const scope = view === 'mine' ? 'p.author_id=?' : view === 'working' ? "p.author_id=? AND w.status IN ('draft','pending','changes_requested')" : view === 'queue' ? "p.author_id<>? AND w.status='pending'" : '1=1';
  const values: (string|null|number)[] = view === 'all' || view === 'related' ? [] : [userId];
  const search=query ? `%${query.replace(/[=%_]/g,'=$&')}%` : null;
  if(search)values.push(search,search);
  values.push(after,after,8);
  const [rows] = await conn.query<ItemRow[]>(`SELECT p.id, r.title, u.display_name AS authorName,
    ${working ? 'w.status' : "'published'"} AS status, ${view === 'working' ? 'w.feedback' : 'NULL'} AS feedback
    FROM podcasts p ${revisionJoin} JOIN users u ON u.id=p.author_id
    WHERE ${scope} ${search ? "AND (r.title LIKE ? ESCAPE '=' OR r.description LIKE ? ESCAPE '=')" : ''} AND (? IS NULL OR p.id>?) ORDER BY p.id LIMIT ?`,values);
  const page=rows.slice(0,7);
  return {items:page.map(({id,title,authorName,status,feedback})=>({id,title,authorName,status,feedback})),nextCursor:rows.length>7?page[page.length-1].id:null};
}

/** Aggregate public publications only; private working copies never affect this number. */
export async function countPublicPodcasts(conn:PoolConnection):Promise<number> {
  const [rows]=await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM podcast_publications');
  return Number(rows[0].total);
}
