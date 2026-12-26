import type {Pool, RowDataPacket} from 'mysql2/promise';

interface PublishedPodcast extends RowDataPacket {id:string; title:string; authorName:string}

/** Read the current published revision only, ordered using the publication date index. */
export async function listLatestPublicPodcasts(pool:Pool) {
 const [rows]=await pool.query<PublishedPodcast[]>(`SELECT pub.podcast_id AS id, r.title, u.display_name AS authorName
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id
  JOIN users u ON u.id=p.author_id
  ORDER BY pub.published_at DESC, pub.podcast_id DESC LIMIT 6`);
 return rows.map(({id,title,authorName})=>({id,title,authorName}));
}
