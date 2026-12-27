import {randomUUID} from 'node:crypto';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {podcastCommentInput} from '../validators/comment-create-validators.js';

type Actor={userId:string;sessionId:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Code='INVALID'|'UNAUTHORIZED'|'NOT_FOUND'|'PARENT_UNAVAILABLE'|'UNCERTAIN';
export class CommentWriteError extends Error {constructor(readonly code:Code,options?:ErrorOptions){super(code,options)}}

/** Transactional core; not an HTTP endpoint. The caller must authenticate, enforce
 * CSRF and apply a shared rate limiter before calling. The locked account and
 * podcast coordinate with account/content deletion and publication changes. */
export function createPodcastCommentWriter(pool:Pool) {
 return async (actor:Actor,podcastId:string,raw:unknown)=>{
  if(!uuid.test(podcastId))throw new CommentWriteError('INVALID');
  const parsed=podcastCommentInput.validate(raw,{convert:false,abortEarly:true});if(parsed.error)throw new CommentWriteError('INVALID');
  const input=parsed.value as {body:string;parentId:string|null},body=input.body.trim(),parentId=input.parentId??null;
  if(!body)throw new CommentWriteError('INVALID');
  const conn=await pool.getConnection();let committing=false;
  try{
   await conn.beginTransaction();
   try{
    const [session]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
     WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
    if(session.length!==1)throw new CommentWriteError('UNAUTHORIZED');
    const [podcast]=await conn.execute<RowDataPacket[]>(`SELECT p.author_id AS authorId FROM podcasts p
     JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.id=? FOR UPDATE`,[podcastId]);
    if(podcast.length!==1)throw new CommentWriteError('NOT_FOUND');
    if(parentId){
     let ancestor:string|null=parentId;const seen=new Set<string>();
     while(ancestor){if(seen.has(ancestor)||seen.size>=9)throw new CommentWriteError('PARENT_UNAVAILABLE');seen.add(ancestor);
      const [rows]:[RowDataPacket[],unknown]=await conn.execute<RowDataPacket[]>("SELECT id,parent_id AS parentId FROM comments WHERE id=? AND podcast_id=? AND status='approved' FOR UPDATE",[ancestor,podcastId]);
      if(rows.length!==1)throw new CommentWriteError('PARENT_UNAVAILABLE');ancestor=(rows[0].parentId as string|null)??null;
     }
    }
    const id=randomUUID(),status=podcast[0].authorId===actor.userId?'approved':'pending';
    await conn.execute('INSERT INTO comments (id,podcast_id,parent_id,author_id,body,status) VALUES (?,?,?,?,?,?)',[id,podcastId,parentId,actor.userId,body,status]);
    committing=true;await conn.commit();return {id,status};
   }catch(error){if(committing)throw new CommentWriteError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(rollbackError){throw new CommentWriteError('UNCERTAIN',{cause:rollbackError})}throw error}
  }finally{conn.release()}
 };
}
