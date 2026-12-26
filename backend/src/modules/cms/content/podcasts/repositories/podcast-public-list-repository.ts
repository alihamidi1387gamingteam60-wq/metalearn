import type {Pool, RowDataPacket} from 'mysql2/promise';

interface PublishedPodcast extends RowDataPacket {id:string; title:string; authorName:string; episodeNumber:number|string}

/** Rank all currently published podcasts by creation before selecting the latest eight publications. */
export async function listLatestPublicPodcasts(pool:Pool) {
 const [rows]=await pool.query<PublishedPodcast[]>(`SELECT ranked.id, ranked.title, ranked.authorName, ranked.episodeNumber FROM (
  SELECT pub.podcast_id AS id, r.title, u.display_name AS authorName, pub.published_at AS publishedAt,
    ROW_NUMBER() OVER (ORDER BY p.created_at ASC, p.id ASC) AS episodeNumber
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id
  JOIN users u ON u.id=p.author_id
 ) ranked ORDER BY ranked.publishedAt DESC, ranked.id DESC LIMIT 8`);
 return rows.map(({id,title,authorName,episodeNumber})=>({id,title,authorName,episodeNumber:Number(episodeNumber)}));
}
