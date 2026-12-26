import type {Pool, RowDataPacket} from 'mysql2/promise';

interface PublishedPodcast extends RowDataPacket {id:string; title:string; authorName:string; episodeNumber:number|string}

/** Rank all currently published podcasts by creation before selecting the latest six publications. */
export async function listLatestPublicPodcasts(pool:Pool) {
 const [rows]=await pool.query<PublishedPodcast[]>(`SELECT ranked.id, ranked.title, ranked.authorName, ranked.episodeNumber FROM (
  SELECT pub.podcast_id AS id, r.title, u.display_name AS authorName, pub.published_at AS publishedAt,
    ROW_NUMBER() OVER (ORDER BY p.created_at ASC, p.id ASC) AS episodeNumber
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id
  JOIN users u ON u.id=p.author_id
 ) ranked ORDER BY ranked.publishedAt DESC, ranked.id DESC LIMIT 6`);
 return rows.map(({id,title,authorName,episodeNumber})=>({id,title,authorName,episodeNumber:Number(episodeNumber)}));
}

interface PublicDetail extends RowDataPacket {id:string;revisionId:string;title:string;description:string|null;authorName:string;authorAvatarId:number|null;authorHasPhoto:number|boolean;publishedAt:Date|string;episodeNumber:number|string}
/** Resolve by immutable podcast ID, not rank: rank can change when a publication is removed. */
export async function findPublicPodcast(pool:Pool,id:string) {
 const [rows]=await pool.execute<PublicDetail[]>(`SELECT ranked.id,ranked.revisionId,ranked.title,ranked.description,ranked.authorName,ranked.authorAvatarId,ranked.authorHasPhoto,ranked.publishedAt,ranked.episodeNumber FROM (
  SELECT pub.podcast_id AS id,pub.revision_id AS revisionId,r.title,r.description,u.display_name AS authorName,u.avatar_id AS authorAvatarId,(u.avatar_photo_key IS NOT NULL) AS authorHasPhoto,pub.published_at AS publishedAt,
   ROW_NUMBER() OVER (ORDER BY p.created_at ASC,p.id ASC) AS episodeNumber
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id JOIN users u ON u.id=p.author_id
 ) ranked WHERE ranked.id=?`,[id]);
 const row=rows[0];if(!row)return null;
 // Recheck current publication when fetching tags; never expose a pending revision.
 const [tags]=await pool.execute<RowDataPacket[]>(`SELECT t.name FROM podcast_revision_tags rt
  JOIN podcast_tags t ON t.id=rt.tag_id JOIN podcast_publications pub ON pub.revision_id=rt.revision_id
  WHERE pub.podcast_id=? AND pub.revision_id=? ORDER BY t.name`,[id,row.revisionId]);
 return {id:row.id,title:row.title,description:row.description,authorName:row.authorName,authorAvatarId:typeof row.authorAvatarId==='number'&&Number.isInteger(row.authorAvatarId)&&row.authorAvatarId>=1&&row.authorAvatarId<=8?row.authorAvatarId:null,authorHasPhoto:Number(row.authorHasPhoto)===1,publishedAt:row.publishedAt,episodeNumber:Number(row.episodeNumber),tags:tags.map(tag=>String(tag.name))};
}

interface PublicNeighbors extends RowDataPacket {previousId:string|null;previousTitle:string|null;nextId:string|null;nextTitle:string|null}
/** Neighbors use the public latest-list order: newest publication first, then ID descending. */
export async function findPublicPodcastNeighbors(pool:Pool,id:string) {
 const [rows]=await pool.execute<PublicNeighbors[]>(`SELECT prev_pub.podcast_id AS previousId, previous_revision.title AS previousTitle,
   next_pub.podcast_id AS nextId, next_revision.title AS nextTitle
  FROM podcast_publications current_publication
  LEFT JOIN podcast_publications prev_pub ON prev_pub.podcast_id=(SELECT p.podcast_id FROM podcast_publications p
   WHERE p.published_at>current_publication.published_at OR (p.published_at=current_publication.published_at AND p.podcast_id>current_publication.podcast_id)
   ORDER BY p.published_at ASC,p.podcast_id ASC LIMIT 1)
  LEFT JOIN podcast_revisions previous_revision ON previous_revision.id=prev_pub.revision_id AND previous_revision.podcast_id=prev_pub.podcast_id
  LEFT JOIN podcast_publications next_pub ON next_pub.podcast_id=(SELECT p.podcast_id FROM podcast_publications p
   WHERE p.published_at<current_publication.published_at OR (p.published_at=current_publication.published_at AND p.podcast_id<current_publication.podcast_id)
   ORDER BY p.published_at DESC,p.podcast_id DESC LIMIT 1)
  LEFT JOIN podcast_revisions next_revision ON next_revision.id=next_pub.revision_id AND next_revision.podcast_id=next_pub.podcast_id
  WHERE current_publication.podcast_id=?`,[id]);
 const row=rows[0];if(!row)return null;
 return {previous:row.previousId&&row.previousTitle!==null?{id:row.previousId,title:row.previousTitle}:null,next:row.nextId&&row.nextTitle!==null?{id:row.nextId,title:row.nextTitle}:null};
}
