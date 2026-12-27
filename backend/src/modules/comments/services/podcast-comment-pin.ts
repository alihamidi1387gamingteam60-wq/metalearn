import type {Pool,RowDataPacket} from 'mysql2/promise';
import {CommentModerationError} from './podcast-comment-moderation.js';
import {isMissingPodcastCommentPinTable} from './podcast-comment-pin-table.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Actor={userId:string;sessionId:string};

/** Recheck active account, session and the actual recorder inside the same transaction. */
export function createPodcastCommentPin(pool:Pool){
 return async (actor:Actor,podcastId:string,command?:{commentId:string;pinned:boolean})=>{
  if(!uuid.test(podcastId)||(command&&!uuid.test(command.commentId)))throw new CommentModerationError('INVALID');
  const conn=await pool.getConnection();let committing=false;
  try{await conn.beginTransaction();try{
   const [session]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
   if(session.length!==1)throw new CommentModerationError('UNAUTHORIZED');
   const [podcast]=await conn.execute<RowDataPacket[]>(`SELECT p.author_id AS authorId FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.id=? FOR UPDATE`,[podcastId]);
   if(podcast.length!==1)throw new CommentModerationError('NOT_FOUND');
   if(podcast[0].authorId!==actor.userId)throw new CommentModerationError('FORBIDDEN');
   if(!command){try{await conn.execute('SELECT comment_id FROM podcast_comment_pins WHERE podcast_id=? LIMIT 1',[podcastId])}catch(error){if(!isMissingPodcastCommentPinTable(error))throw error;await conn.commit();return {canPin:false}}}
   if(command){
    const [comments]=await conn.execute<RowDataPacket[]>("SELECT id,parent_id AS parentId,status FROM comments WHERE podcast_id=? AND id=? FOR UPDATE",[podcastId,command.commentId]);
    if(comments.length!==1)throw new CommentModerationError('NOT_FOUND');
    if(comments[0].parentId!==null||comments[0].status!=='approved')throw new CommentModerationError('CONFLICT');
    if(command.pinned)await conn.execute('INSERT INTO podcast_comment_pins (podcast_id,comment_id) VALUES (?,?) ON DUPLICATE KEY UPDATE comment_id=VALUES(comment_id)',[podcastId,command.commentId]);
    else await conn.execute('DELETE FROM podcast_comment_pins WHERE podcast_id=? AND comment_id=?',[podcastId,command.commentId]);
   }
   committing=true;await conn.commit();return {canPin:true};
  }catch(error){if(committing)throw new CommentModerationError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(cause){throw new CommentModerationError('UNCERTAIN',{cause})}if(isMissingPodcastCommentPinTable(error))throw new CommentModerationError('UNAVAILABLE',{cause:error});throw error}}
  finally{conn.release()}
 };
}
