import type {Pool, RowDataPacket} from 'mysql2/promise';

interface PublishedPodcast extends RowDataPacket {id:string; title:string; authorName:string; episodeNumber:number|string}
interface ArchivePodcast extends PublishedPodcast {description:string|null}

/** Rank currently published podcasts by creation and select the six newest episodes. */
export async function listLatestPublicPodcasts(pool:Pool) {
 const [rows]=await pool.query<PublishedPodcast[]>(`SELECT ranked.id, ranked.title, ranked.authorName, ranked.episodeNumber FROM (
  SELECT pub.podcast_id AS id, r.title, u.display_name AS authorName, ROW_NUMBER() OVER (ORDER BY p.created_at ASC, p.id ASC) AS episodeNumber
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id
  JOIN users u ON u.id=p.author_id
 ) ranked ORDER BY ranked.episodeNumber DESC LIMIT 6`);
 return rows.map(({id,title,authorName,episodeNumber})=>({id,title,authorName,episodeNumber:Number(episodeNumber)}));
}

/** Public, bounded keyset pages; numbering is computed over all published episodes. */
export async function listPublicPodcastPage(pool:Pool,cursor:string|null,search='') {
 const pattern=`%${search.replace(/[!%_]/g,char=>`!${char}`)}%`;
 let createdAt:Date|string|null=null;
 if(cursor){
  const [found]=await pool.execute<RowDataPacket[]>(`SELECT p.created_at AS createdAt FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.id=?`,[cursor]);
  if(found.length!==1)return null;
  createdAt=found[0].createdAt as Date|string;
 }
 const [rows]=await pool.execute<ArchivePodcast[]>(`SELECT ranked.id,ranked.title,ranked.description,ranked.authorName,ranked.episodeNumber FROM (
  SELECT pub.podcast_id AS id,r.title,SUBSTRING(r.description,1,241) AS description,u.display_name AS authorName,p.created_at AS createdAt,
   ROW_NUMBER() OVER (ORDER BY p.created_at ASC,p.id ASC) AS episodeNumber
  FROM podcast_publications pub
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
  JOIN podcasts p ON p.id=pub.podcast_id JOIN users u ON u.id=p.author_id
 ) ranked WHERE ranked.title LIKE ? ESCAPE '!' AND (? IS NULL OR ranked.createdAt<? OR (ranked.createdAt=? AND ranked.id<?))
 ORDER BY ranked.createdAt DESC,ranked.id DESC LIMIT 13`,[pattern,createdAt,createdAt,createdAt,cursor]);
 const items=rows.slice(0,12).map(({id,title,description,authorName,episodeNumber})=>{const chars=Array.from(description??'');return {id,title,description:chars.length>240?chars.slice(0,240).join('')+'…':chars.join(''),authorName,episodeNumber:Number(episodeNumber)}});
 return {items,nextCursor:rows.length>12?items[items.length-1].id:null};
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
 const [related]=await pool.execute<RowDataPacket[]>(`SELECT target_pub.podcast_id AS id, target_revision.title, author.display_name AS authorName, ranks.episodeNumber
  FROM podcast_related rel
  JOIN podcast_publications source_pub ON source_pub.podcast_id=rel.podcast_id AND source_pub.revision_id=rel.revision_id
  JOIN podcast_publications target_pub ON target_pub.podcast_id=rel.related_podcast_id
  JOIN (SELECT pub.podcast_id, ROW_NUMBER() OVER (ORDER BY p.created_at ASC, p.id ASC) AS episodeNumber
   FROM podcast_publications pub JOIN podcasts p ON p.id=pub.podcast_id) ranks ON ranks.podcast_id=target_pub.podcast_id
  JOIN podcast_revisions target_revision ON target_revision.id=target_pub.revision_id AND target_revision.podcast_id=target_pub.podcast_id
  JOIN podcasts target ON target.id=target_pub.podcast_id JOIN users author ON author.id=target.author_id
  WHERE source_pub.podcast_id=? AND source_pub.revision_id=? ORDER BY rel.position LIMIT 4`,[id,row.revisionId]);
 return {id:row.id,title:row.title,description:row.description,authorName:row.authorName,authorAvatarId:typeof row.authorAvatarId==='number'&&Number.isInteger(row.authorAvatarId)&&row.authorAvatarId>=1&&row.authorAvatarId<=8?row.authorAvatarId:null,authorHasPhoto:Number(row.authorHasPhoto)===1,publishedAt:row.publishedAt,episodeNumber:Number(row.episodeNumber),tags:tags.map(tag=>String(tag.name)),related:related.map(({id,title,authorName,episodeNumber})=>({id,title,authorName,episodeNumber:Number(episodeNumber)}))};
}

interface PublicNeighbors extends RowDataPacket {previousId:string|null;previousTitle:string|null;nextId:string|null;nextTitle:string|null}
/** Follow the same creation-time/ID ordering used to calculate public episode numbers. */
export async function findPublicPodcastNeighbors(pool:Pool,id:string) {
 const [rows]=await pool.execute<PublicNeighbors[]>(`SELECT ranked.previousId,ranked.previousTitle,ranked.nextId,ranked.nextTitle FROM (
  SELECT pub.podcast_id AS id,
   LAG(pub.podcast_id) OVER (ORDER BY p.created_at ASC,p.id ASC) AS previousId,
   LAG(r.title) OVER (ORDER BY p.created_at ASC,p.id ASC) AS previousTitle,
   LEAD(pub.podcast_id) OVER (ORDER BY p.created_at ASC,p.id ASC) AS nextId,
   LEAD(r.title) OVER (ORDER BY p.created_at ASC,p.id ASC) AS nextTitle
  FROM podcast_publications pub
  JOIN podcasts p ON p.id=pub.podcast_id
  JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
 ) ranked WHERE ranked.id=?`,[id]);
 const row=rows[0];if(!row)return null;
 return {previous:row.previousId&&row.previousTitle!==null?{id:row.previousId,title:row.previousTitle}:null,next:row.nextId&&row.nextTitle!==null?{id:row.nextId,title:row.nextTitle}:null};
}

/** Count only current publications; do not present a partial duration as a total. */
export async function publicPodcastStats(pool:Pool) {
 const [rows]=await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total,COALESCE(SUM(r.audio_duration_ms),0) AS durationMs,
  COALESCE(SUM(CASE WHEN r.audio_duration_ms IS NULL THEN 1 ELSE 0 END),0) AS missing
  FROM podcast_publications pub JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id`);
 const row=rows[0],total=Number(row.total),durationMs=Number(row.durationMs),missing=Number(row.missing);
 if(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(durationMs)||durationMs<0||!Number.isSafeInteger(missing)||missing<0)throw Error('Invalid podcast statistics');
 return {total,hours:missing?null:Math.floor(durationMs/3600000)};
}
