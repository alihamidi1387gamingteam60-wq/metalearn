import type {Pool,RowDataPacket} from 'mysql2/promise';
import {authorizePodcastCommentReviewer,CommentModerationError} from './podcast-comment-moderation.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Private detail for the same reviewer grant and published podcast scope as the queue. */
export function createPodcastCommentDetail(pool:Pool){return async(actor:{userId:string;sessionId:string},id:string)=>{
 if(!uuid.test(id))throw new CommentModerationError('INVALID');
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  const scope=await authorizePodcastCommentReviewer(conn,actor);
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT c.id,c.podcast_id AS podcastId,c.parent_id AS parentId,c.body,c.status,parent.body AS parentBody,parent_author.display_name AS parentAuthorName,DATE_FORMAT(c.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt,u.display_name AS authorName
   FROM comments c JOIN users u ON u.id=c.author_id JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id
   LEFT JOIN comments parent ON parent.id=c.parent_id AND parent.podcast_id=c.podcast_id
   LEFT JOIN users parent_author ON parent_author.id=parent.author_id
   WHERE c.id=? AND c.status IN ('approved','pending') AND (?=0 OR EXISTS(SELECT 1 FROM podcasts p WHERE p.id=c.podcast_id AND p.author_id=?))`,[id,scope==='own'?1:0,actor.userId]);
  if(rows.length!==1)throw new CommentModerationError('NOT_FOUND');
  const r=rows[0];await conn.commit();return {id:String(r.id),podcastId:String(r.podcastId),parentId:r.parentId??null,parent:r.parentId&&typeof r.parentBody==='string'&&typeof r.parentAuthorName==='string'?{body:r.parentBody,authorName:r.parentAuthorName}:null,body:String(r.body),status:String(r.status),createdAt:r.createdAt,authorName:String(r.authorName)};
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}}
