import type {Pool,RowDataPacket} from 'mysql2/promise';
import {authorizePodcastCommentReviewer,CommentModerationError} from './podcast-comment-moderation.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Pending queue is private, bounded and checked against the current session and
 * grant under the same locks used by permission changes. */
export function createPodcastCommentQueue(pool:Pool){return async(actor:{userId:string;sessionId:string},cursor:string|null,status:'pending'|'approved'='pending')=>{
 if(!['pending','approved'].includes(status)||(cursor!==null&&!uuid.test(cursor)))throw new CommentModerationError('INVALID');
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  await authorizePodcastCommentReviewer(conn,actor);
  let created:string|null=null;if(cursor){const [c]=await conn.execute<RowDataPacket[]>("SELECT DATE_FORMAT(created_at,'%Y-%m-%d %H:%i:%s.%f') AS created FROM comments WHERE id=? AND podcast_id IS NOT NULL AND status=?",[cursor,status]);if(!c.length)throw new CommentModerationError('CONFLICT');created=String(c[0].created)}
  const [counts]=await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM comments c JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id WHERE c.status='approved'`);
  const totalPublished=Number(counts[0]?.total);if(!Number.isSafeInteger(totalPublished)||totalPublished<0)throw new Error('Invalid published comment count');
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT c.id,c.podcast_id AS podcastId,c.parent_id AS parentId,c.body,c.created_at AS createdAt,u.display_name AS authorName,r.title AS podcastTitle
   FROM comments c JOIN users u ON u.id=c.author_id JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=pub.podcast_id
   WHERE c.status=? AND c.podcast_id IS NOT NULL AND (? IS NULL OR c.created_at<? OR (c.created_at=? AND c.id<?)) ORDER BY c.created_at DESC,c.id DESC LIMIT 8`,[status,created,created,created,cursor]);
  const items=rows.slice(0,7).map(r=>({id:String(r.id),podcastId:String(r.podcastId),parentId:r.parentId??null,body:String(r.body),createdAt:r.createdAt,authorName:String(r.authorName),podcastTitle:String(r.podcastTitle)}));
  await conn.commit();return {items,nextCursor:rows.length>7?items[items.length-1].id:null,totalPublished};
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}}
