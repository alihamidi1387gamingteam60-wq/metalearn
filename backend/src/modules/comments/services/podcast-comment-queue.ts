import type {Pool,RowDataPacket} from 'mysql2/promise';
import {authorizePodcastCommentReviewer,CommentModerationError} from './podcast-comment-moderation.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Pending queue is private, bounded and checked against the current session and
 * grant under the same locks used by permission changes. */
export function createPodcastCommentQueue(pool:Pool){return async(actor:{userId:string;sessionId:string},cursor:string|null,status:'pending'|'approved'='pending',ownOnly=false)=>{
 if(!['pending','approved'].includes(status)||(cursor!==null&&!uuid.test(cursor)))throw new CommentModerationError('INVALID');
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  const access=await authorizePodcastCommentReviewer(conn,actor);const scope=ownOnly?'own':access;
  let created:string|null=null;if(cursor){const [c]=await conn.execute<RowDataPacket[]>("SELECT DATE_FORMAT(created_at,'%Y-%m-%d %H:%i:%s.%f') AS created FROM comments WHERE id=? AND podcast_id IS NOT NULL AND status=? AND (?=0 OR EXISTS(SELECT 1 FROM podcasts p WHERE p.id=comments.podcast_id AND p.author_id=?))",[cursor,status,scope==='own'?1:0,actor.userId]);if(!c.length)throw new CommentModerationError('CONFLICT');created=String(c[0].created)}
  const [counts]=await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM comments c JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id WHERE c.status='approved' AND (?=0 OR EXISTS(SELECT 1 FROM podcasts p WHERE p.id=c.podcast_id AND p.author_id=?))`,[scope==='own'?1:0,actor.userId]);
  const totalPublished=Number(counts[0]?.total);if(!Number.isSafeInteger(totalPublished)||totalPublished<0)throw new Error('Invalid published comment count');
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT c.id,c.podcast_id AS podcastId,c.body,u.display_name AS authorName
   FROM comments c JOIN users u ON u.id=c.author_id JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id
   WHERE c.status=? AND c.podcast_id IS NOT NULL AND (?=0 OR EXISTS(SELECT 1 FROM podcasts p WHERE p.id=c.podcast_id AND p.author_id=?)) AND (? IS NULL OR c.created_at<? OR (c.created_at=? AND c.id<?)) ORDER BY c.created_at DESC,c.id DESC LIMIT 8`,[status,scope==='own'?1:0,actor.userId,created,created,created,cursor]);
  const items=rows.slice(0,7).map(r=>({id:String(r.id),podcastId:String(r.podcastId),body:String(r.body),authorName:String(r.authorName)}));
  await conn.commit();return {items,nextCursor:rows.length>7?items[items.length-1].id:null,totalPublished};
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}}

/** Count the same pending comments visible in the queue, under the reviewer gate. */
export function createPodcastCommentQueueCount(pool:Pool){return async(actor:{userId:string;sessionId:string})=>{
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  const scope=await authorizePodcastCommentReviewer(conn,actor);
  const [rows]=await conn.execute<RowDataPacket[]>("SELECT COUNT(*) AS total FROM comments c JOIN users u ON u.id=c.author_id JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id WHERE c.status='pending' AND c.podcast_id IS NOT NULL AND (?=0 OR EXISTS(SELECT 1 FROM podcasts p WHERE p.id=c.podcast_id AND p.author_id=?))",[scope==='own'?1:0,actor.userId]);
  const count=Number(rows[0]?.total);if(!Number.isSafeInteger(count)||count<0)throw new Error('Invalid pending comment count');
  await conn.commit();return {count};
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}}
