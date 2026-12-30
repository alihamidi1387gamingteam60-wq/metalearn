import {randomUUID} from 'node:crypto';
import {open} from 'node:fs/promises';
import {errorLogger} from '../../../../../observability/error-logger.js';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {createArticleImageStorage,DEFAULT_ARTICLE_IMAGE_DIR} from './article-image-storage.js';

type Actor={userId:string;sessionId:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export class ArticleDeleteError extends Error {
 constructor(public readonly code:'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'OUTCOME_UNCERTAIN'){super(code)}
}
async function authorize(conn:PoolConnection,actor:Actor) {
 const [owner]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');
 if(owner.length!==1)throw new ArticleDeleteError('FORBIDDEN');
 const [allowed]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
  WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
  AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
   OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
   AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:delete'))) FOR UPDATE`,[actor.userId,actor.sessionId]);
 if(allowed.length!==1)throw new ArticleDeleteError('FORBIDDEN');
}
/** The durable DB outbox is written in the same transaction as deletion. */
export function createArticleDeleteService(pool:Pool,directory=DEFAULT_ARTICLE_IMAGE_DIR) {
 const storage=createArticleImageStorage(directory);
 let nextCursor='';
 async function processJob(id:string):Promise<boolean> {
  const conn=await pool.getConnection();
  try {await conn.beginTransaction();try{
   const [rows]=await conn.execute<RowDataPacket[]>('SELECT keys_json AS keysJson,completed_at AS completedAt FROM article_deletion_jobs WHERE id=? FOR UPDATE',[id]);
   if(!rows.length){await conn.commit();return false}
   if(rows[0].completedAt){await conn.commit();return true}
   const keys:unknown=JSON.parse(String(rows[0].keysJson));
   if(!Array.isArray(keys)||!keys.every(key=>typeof key==='string'&&uuid.test(key)))throw new Error('Invalid article deletion job');
   for(const key of keys){
    const [refs]=await conn.execute<RowDataPacket[]>('SELECT id FROM article_media WHERE storage_key=? LIMIT 1 FOR UPDATE',[key]);
    if(refs.length)throw new Error('Article media is still referenced');
    await storage.discard(key);
   }
   // Persist directory entry removals before marking the outbox job complete.
   if(keys.length){const folder=await open(directory,'r');try{await folder.sync()}finally{await folder.close()}}
   await conn.execute('UPDATE article_deletion_jobs SET completed_at=UTC_TIMESTAMP(3) WHERE id=?',[id]);
   await conn.commit();return true;
  }catch(error){await conn.rollback().catch(()=>{});throw error}}finally{conn.release()}
 }
 return {
  async remove(actor:Actor,id:string,revisionId:string,workingRevisionId:string|null,title:string) {
   const conn=await pool.getConnection(),jobId=randomUUID();let committing=false;
   try{await conn.beginTransaction();try{
    await authorize(conn,actor);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.published_revision_id AS revisionId,a.working_revision_id AS workingRevisionId,r.title
     FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
     WHERE a.id=? AND a.published_at IS NOT NULL FOR UPDATE`,[id]);
    if(rows.length!==1)throw new ArticleDeleteError('NOT_FOUND');
    const row=rows[0];if(row.revisionId!==revisionId||(row.workingRevisionId??null)!==workingRevisionId||row.title!==title)throw new ArticleDeleteError('CONFLICT');
    const [media]=await conn.execute<RowDataPacket[]>('SELECT storage_key AS storageKey FROM article_media WHERE article_id=? FOR UPDATE',[id]);
    const keys=media.map(item=>String(item.storageKey));if(!keys.every(key=>uuid.test(key)))throw new Error('Invalid article media key');
    await conn.execute('INSERT INTO article_deletion_jobs (id,article_id,keys_json) VALUES (?,?,?)',[jobId,id,JSON.stringify(keys)]);
    await conn.execute('UPDATE articles SET working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,published_revision_id=NULL,published_at=NULL,published_by=NULL WHERE id=?',[id]);
    await conn.execute('DELETE FROM article_related WHERE article_id=? OR related_article_id=?',[id,id]);
    await conn.execute('DELETE FROM article_revision_media WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM article_revisions WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM article_media WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM articles WHERE id=?',[id]);
    committing=true;await conn.commit();
   }catch(error){if(committing)throw new ArticleDeleteError('OUTCOME_UNCERTAIN');try{await conn.rollback()}catch{throw new ArticleDeleteError('OUTCOME_UNCERTAIN')}throw error}}finally{conn.release()}
   let cleanupComplete=false;try{cleanupComplete=await processJob(jobId)}catch{}
   return {jobId,cleanupComplete};
  },
  async status(actor:Actor,id:string) {
   const conn=await pool.getConnection();try{await conn.beginTransaction();try{
    await authorize(conn,actor);const [rows]=await conn.execute<RowDataPacket[]>('SELECT completed_at AS completedAt FROM article_deletion_jobs WHERE id=?',[id]);
    if(!rows.length)throw new ArticleDeleteError('NOT_FOUND');await conn.commit();return {cleanupComplete:!!rows[0].completedAt};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async processJob(id:string){return processJob(id)},
  async processPending() {
   let after=nextCursor;for(let batch=0;batch<20;batch++){
    const [rows]=await pool.execute<RowDataPacket[]>('SELECT id FROM article_deletion_jobs WHERE completed_at IS NULL AND id>? ORDER BY id LIMIT 50',[after]);
    if(!rows.length){nextCursor='';break}
    for(const row of rows){after=String(row.id);try{await processJob(after)}catch(error){errorLogger.background('article_media_cleanup',error)}}
    nextCursor=after;if(rows.length<50){nextCursor='';break}
   }
  }
 };
}
export type ArticleDeleteService=ReturnType<typeof createArticleDeleteService>;
