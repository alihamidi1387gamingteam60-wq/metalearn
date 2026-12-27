import {randomUUID} from 'node:crypto';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {deletePodcastCommentTrees} from '../repositories/comment-deletion.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Actor={userId:string;sessionId:string};
export class CommentModerationError extends Error {constructor(readonly code:'INVALID'|'UNAUTHORIZED'|'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'UNCERTAIN'|'UNAVAILABLE',options?:ErrorOptions){super(code,options)}}

/** The session and authorization are rechecked inside the transaction. Owner or
 * an active admin with moderation access or scoped podcast management access. */
export async function authorizePodcastCommentReviewer(conn:PoolConnection,actor:Actor) {
 const [owner]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
 if(owner.length!==1)throw new CommentModerationError('UNAUTHORIZED');
 const [sessions]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
 if(sessions.length!==1)throw new CommentModerationError('UNAUTHORIZED');
 const [grants]=await conn.execute<RowDataPacket[]>(`SELECT 1 FROM platform_owner WHERE singleton=1 AND user_id=? UNION ALL SELECT 1 FROM user_role_assignments r JOIN admin_permission_grants g ON g.user_id=r.user_id AND g.permission='comments:podcasts:moderate' WHERE r.user_id=? AND r.role_id='admin' LIMIT 1`,[actor.userId,actor.userId]);
 if(grants.length)return 'all' as const;
 const [own]=await conn.execute<RowDataPacket[]>("SELECT 1 FROM user_role_assignments r JOIN admin_permission_grants g ON g.user_id=r.user_id AND g.permission='podcasts:update' WHERE r.user_id=? AND r.role_id='admin' LIMIT 1",[actor.userId]);
 if(!own.length)throw new CommentModerationError('FORBIDDEN');
 return 'own' as const;
}
export function createPodcastCommentModeration(pool:Pool) {
 return async (actor:Actor,podcastId:string,commentId:string,action:'approve'|'reject'|'delete'|'edit'|'reply',body?:string)=>{
  if(!uuid.test(podcastId)||!uuid.test(commentId)||!['approve','reject','delete','edit','reply'].includes(action))throw new CommentModerationError('INVALID');
  if((action==='edit'||action==='reply')&&(typeof body!=='string'||!body.trim()||body.length>1000))throw new CommentModerationError('INVALID');
  const conn=await pool.getConnection();let committing=false;
  try {await conn.beginTransaction();try {
   const scope=await authorizePodcastCommentReviewer(conn,actor);
   const [target]=await conn.execute<RowDataPacket[]>('SELECT id,author_id AS authorId FROM podcasts WHERE id=? FOR UPDATE',[podcastId]);if(!target.length)throw new CommentModerationError('NOT_FOUND');
   if(scope==='own'&&target[0].authorId!==actor.userId)throw new CommentModerationError('FORBIDDEN');
   const [comments]=await conn.execute<RowDataPacket[]>('SELECT id,parent_id AS parentId,author_id AS authorId,status FROM comments WHERE podcast_id=? AND id=? FOR UPDATE',[podcastId,commentId]);
   const comment=comments[0];if(!comment)throw new CommentModerationError('NOT_FOUND');
   if(action==='approve'||action==='reply'){
    if(comment.authorId===actor.userId)throw new CommentModerationError('FORBIDDEN');
    if(comment.status!=='pending')throw new CommentModerationError('CONFLICT');
    // A child can only be made public if its entire parent chain is public.
    let parent=comment.parentId as string|null;const seen=new Set<string>([commentId]);
    while(parent){if(seen.has(parent)||seen.size>=10)throw new CommentModerationError('CONFLICT');seen.add(parent);const [rows]=await conn.execute<RowDataPacket[]>('SELECT parent_id AS parentId,status FROM comments WHERE id=? AND podcast_id=? FOR UPDATE',[parent,podcastId]);if(!rows.length||rows[0].status!=='approved')throw new CommentModerationError('CONFLICT');parent=rows[0].parentId as string|null}
    // The public thread renders replies through depth nine; do not publish an invisible reply.
    if(action==='reply'&&seen.size>=10)throw new CommentModerationError('CONFLICT');
    const [published]=await conn.execute<RowDataPacket[]>('SELECT podcast_id FROM podcast_publications WHERE podcast_id=?',[podcastId]);if(!published.length)throw new CommentModerationError('CONFLICT');
    await conn.execute("UPDATE comments SET status='approved',updated_at=UTC_TIMESTAMP(3) WHERE id=? AND podcast_id=?",[commentId,podcastId]);
    if(action==='reply')await conn.execute("INSERT INTO comments (id,podcast_id,parent_id,author_id,body,status) VALUES (?,?,?,?,?,'approved')",[randomUUID(),podcastId,commentId,actor.userId,body!.trim()]);
   } else if(action==='reject'){
    if(comment.status!=='pending')throw new CommentModerationError('CONFLICT');
    await deletePodcastCommentTrees(conn,podcastId,undefined,commentId);
   } else if(action==='edit') await conn.execute('UPDATE comments SET body=?,updated_at=UTC_TIMESTAMP(3) WHERE id=? AND podcast_id=?',[body!.trim(),commentId,podcastId]);
   else await deletePodcastCommentTrees(conn,podcastId,undefined,commentId);
   committing=true;await conn.commit();
  }catch(error){if(committing)throw new CommentModerationError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(cause){throw new CommentModerationError('UNCERTAIN',{cause})}throw error}}
  finally{conn.release()}
 };
}
