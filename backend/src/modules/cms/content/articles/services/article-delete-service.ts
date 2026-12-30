import {randomUUID} from 'node:crypto';
import {mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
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
 const [allowed]=await conn.execute<RowDataPacket[]>(`SELECT u.id,
  EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id) AS isOwner,
  EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:delete') AS canDeleteOthers
  FROM users u JOIN auth_sessions s ON s.user_id=u.id
  WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
  AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
   OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AND EXISTS(SELECT 1 FROM admin_permission_grants access_grant WHERE access_grant.user_id=u.id AND access_grant.permission IN ('articles:update','articles:approve','articles:edit-others','articles:delete')))) FOR UPDATE`,[actor.userId,actor.sessionId]);
 if(allowed.length!==1)throw new ArticleDeleteError('FORBIDDEN');
 return {owner:Number(allowed[0].isOwner)===1,canDeleteOthers:Number(allowed[0].canDeleteOthers)===1};
}
/** As with podcast deletion, record media before commit and clean it after a confirmed commit. */
export function createArticleDeleteService(pool:Pool,directory=DEFAULT_ARTICLE_IMAGE_DIR) {
 const storage=createArticleImageStorage(directory);
 return {
  async remove(actor:Actor,id:string,revisionId:string,workingRevisionId:string|null,title:string) {
   const conn=await pool.getConnection();let committing=false,journal:string|undefined,keys:string[]=[];
   try{await conn.beginTransaction();try{
    const permission=await authorize(conn,actor);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.author_id AS authorId,a.published_revision_id AS revisionId,a.working_revision_id AS workingRevisionId,r.title
     FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
     WHERE a.id=? AND a.published_at IS NOT NULL FOR UPDATE`,[id]);
    if(rows.length!==1)throw new ArticleDeleteError('NOT_FOUND');
    const row=rows[0];if(!permission.owner&&!permission.canDeleteOthers&&String(row.authorId).toLowerCase()!==actor.userId.toLowerCase())throw new ArticleDeleteError('FORBIDDEN');if(row.revisionId!==revisionId||(row.workingRevisionId??null)!==workingRevisionId||row.title!==title)throw new ArticleDeleteError('CONFLICT');
    const [media]=await conn.execute<RowDataPacket[]>('SELECT storage_key AS storageKey FROM article_media WHERE article_id=? FOR UPDATE',[id]);
    keys=media.map(item=>String(item.storageKey));if(!keys.every(key=>uuid.test(key)))throw new Error('Invalid article media key');
    await conn.execute('UPDATE articles SET working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,published_revision_id=NULL,published_at=NULL,published_by=NULL WHERE id=?',[id]);
    await conn.execute('DELETE FROM article_related WHERE article_id=? OR related_article_id=?',[id,id]);
    await conn.execute('DELETE FROM article_revision_media WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM article_revisions WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM article_media WHERE article_id=?',[id]);
    await conn.execute('DELETE FROM articles WHERE id=?',[id]);
    if(keys.length){
     const folder=join(directory,'deletion-journal');await mkdir(folder,{recursive:true,mode:0o700});journal=join(folder,`${randomUUID()}.json`);
     const handle=await open(journal,'wx',0o600);try{await handle.writeFile(JSON.stringify({articleId:id,keys}));await handle.sync()}finally{await handle.close()}
    }
    committing=true;await conn.commit();
   }catch(error){
    // A lost commit or failed rollback may have committed: preserve both journal and files.
    if(committing)throw new ArticleDeleteError('OUTCOME_UNCERTAIN');
    try{await conn.rollback()}catch{throw new ArticleDeleteError('OUTCOME_UNCERTAIN')}
    if(journal)await unlink(journal).catch(()=>{});throw error;
   }}finally{conn.release()}
   let cleanupComplete=true;
   for(const key of keys)try{
    const [refs]=await pool.execute<RowDataPacket[]>('SELECT id FROM article_media WHERE storage_key=? LIMIT 1',[key]);
    if(refs.length){cleanupComplete=false;continue}
    await storage.discard(key);
   }catch{cleanupComplete=false}
   if(cleanupComplete&&journal)try{await unlink(journal)}catch{cleanupComplete=false}
   return {cleanupComplete};
  }
 };
}
export type ArticleDeleteService=ReturnType<typeof createArticleDeleteService>;
