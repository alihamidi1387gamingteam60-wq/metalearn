import type {Pool,RowDataPacket} from 'mysql2/promise';
import {authorizePodcastCommentReviewer,CommentModerationError} from './podcast-comment-moderation.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Private detail for the same reviewer grant and published podcast scope as the queue. */
export function createPodcastCommentDetail(pool:Pool){return async(actor:{userId:string;sessionId:string},id:string)=>{
 if(!uuid.test(id))throw new CommentModerationError('INVALID');
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  await authorizePodcastCommentReviewer(conn,actor);
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT c.id,c.podcast_id AS podcastId,c.parent_id AS parentId,c.body,c.status,DATE_FORMAT(c.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt,u.display_name AS authorName
   FROM comments c JOIN users u ON u.id=c.author_id JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id
   WHERE c.id=? AND c.status IN ('approved','pending')`,[id]);
  if(rows.length!==1)throw new CommentModerationError('NOT_FOUND');
  const r=rows[0];await conn.commit();return {id:String(r.id),podcastId:String(r.podcastId),parentId:r.parentId??null,body:String(r.body),status:String(r.status),createdAt:r.createdAt,authorName:String(r.authorName)};
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}}
