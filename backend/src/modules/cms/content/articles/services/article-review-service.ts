import {randomUUID} from 'node:crypto';
import {mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {createTargetedNotification} from '../../../../notifications/services/targeted-notification.js';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {createArticleImageStorage,DEFAULT_ARTICLE_IMAGE_DIR} from './article-image-storage.js';
import {validateArticleCreate,InvalidArticleInput} from '../validators/article-create-validator.js';
import {parseArticleRevisionContent} from './article-revision-content.js';
type Actor={userId:string;sessionId:string};
export class ArticleReviewError extends Error {constructor(public readonly code:'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'INVALID'|'MEDIA_UNAVAILABLE'|'OUTCOME_UNCERTAIN'){super(code)}}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function authorize(conn:PoolConnection,actor:Actor) {
 const [owner]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');if(owner.length!==1)throw new ArticleReviewError('FORBIDDEN');
 const [rows]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
  WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
  AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
   OR (EXISTS(SELECT 1 FROM user_role_assignments x WHERE x.user_id=u.id AND x.role_id='admin') AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:approve'))) FOR UPDATE`,[actor.userId,actor.sessionId]);
 if(rows.length!==1)throw new ArticleReviewError('FORBIDDEN');
 return String(owner[0].user_id).toLowerCase()===actor.userId.toLowerCase();
}
async function target(conn:PoolConnection,actor:Actor,id:string,ownerMayViewOwn=false) {
 const isOwner=await authorize(conn,actor);
 const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,a.slug,a.author_id AS authorId,a.submitted_by AS submitterId,a.working_revision_id AS revisionId,a.working_status AS status,a.published_revision_id AS publishedId,
  r.title,r.description,r.content_json AS contentJson,r.tags_json AS tagsJson,r.cover_media_id AS coverId,u.display_name AS authorName
  FROM articles a JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id JOIN users u ON u.id=a.author_id WHERE a.id=? FOR UPDATE`,[id]);
 if(!rows.length)throw new ArticleReviewError('NOT_FOUND');const row=rows[0];
 const isSelf=String(row.authorId).toLowerCase()===actor.userId.toLowerCase()||String(row.submitterId??'').toLowerCase()===actor.userId.toLowerCase();
 if(isSelf&&!(ownerMayViewOwn&&isOwner))throw new ArticleReviewError('FORBIDDEN');
 if(row.status!=='pending')throw new ArticleReviewError('CONFLICT');return row;
}
export function createArticleReviewService(pool:Pool,directory=DEFAULT_ARTICLE_IMAGE_DIR) {
 const storage=createArticleImageStorage(directory);
 async function inspect(conn:PoolConnection,row:RowDataPacket) {
  if(typeof row.contentJson!=='string'||row.contentJson.length>1024*1024||typeof row.tagsJson!=='string'||row.tagsJson.length>20000||typeof row.coverId!=='string'||!uuid.test(row.coverId))throw new ArticleReviewError('INVALID');
  let content:unknown,tags:unknown,proposedSlug:string|null;try{const parsed=parseArticleRevisionContent(row.contentJson);content=parsed.content;proposedSlug=parsed.proposedSlug;tags=JSON.parse(row.tagsJson)}catch{throw new ArticleReviewError('INVALID')}
  const ids:string[]=[],seen=new Map<string,number>();
  function copy(node:unknown,depth:number):unknown {
   if(!node||typeof node!=='object'||Array.isArray(node)||depth>24)throw new ArticleReviewError('INVALID');
   const value=node as Record<string,unknown>,copy={...value};
   if(value.type==='image') {if(!value.attrs||typeof value.attrs!=='object'||Array.isArray(value.attrs))throw new ArticleReviewError('INVALID');const attrs=value.attrs as Record<string,unknown>,match=typeof attrs.src==='string'?/^article-media:([0-9a-f-]{36})$/i.exec(attrs.src):null;
    if(!match||!uuid.test(match[1]))throw new ArticleReviewError('INVALID');const id=match[1].toLowerCase();let index=seen.get(id);if(index===undefined){index=ids.length;ids.push(id);seen.set(id,index)}copy.attrs={...attrs,src:`upload:${index}`};}
   if(Array.isArray(value.content))copy.content=value.content.map(child=>copyNode(child,depth+1));return copy;
  }
  const copyNode=copy;const validated=copy(content,0);
  const [related]=await conn.execute<RowDataPacket[]>(`SELECT ar.related_article_id AS id,r.title,r.cover_media_id AS coverId,u.display_name AS authorName FROM article_related ar
   LEFT JOIN articles a ON a.id=ar.related_article_id AND a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL
   LEFT JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id LEFT JOIN users u ON u.id=a.author_id
   WHERE ar.revision_id=? AND ar.article_id=? ORDER BY ar.position`,[row.revisionId,row.id]);
  try{validateArticleCreate({title:row.title,description:row.description,slug:proposedSlug??row.slug,tags,related:related.map(x=>String(x.id)),confirmation:'ارسال برای بررسی',content:validated},ids.length,false,true)}catch(error){if(error instanceof InvalidArticleInput)throw new ArticleReviewError('INVALID');throw error}
  const [media]=await conn.execute<RowDataPacket[]>(`SELECT m.id,m.storage_key AS storageKey FROM article_media m
   WHERE m.article_id=? AND (m.id=? OR EXISTS(SELECT 1 FROM article_revision_media rm WHERE rm.revision_id=? AND rm.article_id=? AND rm.media_id=m.id))`,[row.id,row.coverId,row.revisionId,row.id]);
  const byId=new Map(media.map(item=>[String(item.id).toLowerCase(),String(item.storageKey)]));
  if(!byId.has(String(row.coverId).toLowerCase())||ids.some(id=>!byId.has(id))||media.length!==ids.length+1)throw new ArticleReviewError('MEDIA_UNAVAILABLE');
  for(const key of byId.values())if(!await storage.read(key))throw new ArticleReviewError('MEDIA_UNAVAILABLE');
  return {content,tags,proposedSlug,related:related.map(item=>({id:String(item.id),title:typeof item.title==='string'?item.title:null,authorName:typeof item.authorName==='string'?item.authorName:null,coverId:typeof item.coverId==='string'?item.coverId:null}))};
 }
 return {
  async detail(actor:Actor,id:string) {
   const conn=await pool.getConnection();try{await conn.beginTransaction();try{const row=await target(conn,actor,id,true),body=await inspect(conn,row);await conn.commit();return {canReview:String(row.authorId).toLowerCase()!==actor.userId.toLowerCase()&&String(row.submitterId??'').toLowerCase()!==actor.userId.toLowerCase(),id:String(row.id),revisionId:String(row.revisionId),title:String(row.title),description:String(row.description),slug:String(body.proposedSlug??row.slug),authorName:String(row.authorName),coverId:String(row.coverId),content:body.content,tags:body.tags,related:body.related}}catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async decide(actor:Actor,id:string,expected:string,action:'approve'|'reject',reason:string) {
   const conn=await pool.getConnection();let committing=false,journal:string|undefined;let removedKeys:string[]=[];
   try{await conn.beginTransaction();try{
    const row=await target(conn,actor,id);if(String(row.revisionId)!==expected)throw new ArticleReviewError('CONFLICT');
    if(action==='approve'){
     const inspected=await inspect(conn,row);
     const [related]=await conn.execute<RowDataPacket[]>('SELECT related_article_id AS id FROM article_related WHERE revision_id=? AND article_id=? ORDER BY related_article_id',[row.revisionId,row.id]);
     for(const item of related){const [published]=await conn.execute<RowDataPacket[]>('SELECT id FROM articles WHERE id=? AND published_revision_id IS NOT NULL AND published_at IS NOT NULL FOR UPDATE',[item.id]);if(published.length!==1)throw new ArticleReviewError('CONFLICT')}
     if(inspected.proposedSlug!==null)await conn.execute('UPDATE articles SET slug=?,slug_key=?,published_revision_id=?,published_by=?,published_at=COALESCE(published_at,UTC_TIMESTAMP(3)),working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[inspected.proposedSlug,Buffer.from(inspected.proposedSlug,'utf8'),row.revisionId,actor.userId,id]);
     else await conn.execute('UPDATE articles SET published_revision_id=?,published_by=?,published_at=COALESCE(published_at,UTC_TIMESTAMP(3)),working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[row.revisionId,actor.userId,id]);
    }else{
     const feedback=reason.trim();if(!feedback||feedback.length>2000)throw new ArticleReviewError('INVALID');
     const [sender]=await conn.execute<RowDataPacket[]>('SELECT display_name AS name FROM users WHERE id=? FOR UPDATE',[actor.userId]);if(sender.length!==1)throw new ArticleReviewError('FORBIDDEN');
     await createTargetedNotification(conn,actor.userId,String(sender[0].name),`مقاله «${row.title}» رد شد.\nدلیل رد: ${feedback}`,[String(row.authorId),...(row.submitterId?[String(row.submitterId)]:[])]);
     const published=!!row.publishedId;
     await conn.execute('UPDATE articles SET working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[id]);
     if(published){
      await conn.execute('DELETE FROM article_related WHERE revision_id=? AND article_id=?',[expected,id]);
      await conn.execute('DELETE FROM article_revision_media WHERE revision_id=? AND article_id=?',[expected,id]);
      await conn.execute('DELETE FROM article_revisions WHERE id=? AND article_id=?',[expected,id]);
     }else{
      const [inbound]=await conn.execute<RowDataPacket[]>('SELECT revision_id FROM article_related WHERE related_article_id=? AND article_id<>? LIMIT 1 FOR UPDATE',[id,id]);
      if(inbound.length)throw new ArticleReviewError('CONFLICT');
      await conn.execute('DELETE FROM article_related WHERE article_id=?',[id]);
      await conn.execute('DELETE FROM article_revision_media WHERE article_id=?',[id]);
      await conn.execute('DELETE FROM article_revisions WHERE article_id=?',[id]);
     }
     const [unreferenced]=await conn.execute<RowDataPacket[]>(`SELECT m.id,m.storage_key AS storageKey FROM article_media m WHERE m.article_id=?
      AND NOT EXISTS(SELECT 1 FROM article_revisions r WHERE r.article_id=m.article_id AND r.cover_media_id=m.id)
      AND NOT EXISTS(SELECT 1 FROM article_revision_media rm WHERE rm.article_id=m.article_id AND rm.media_id=m.id) FOR UPDATE`,[id]);
     removedKeys=unreferenced.map(item=>String(item.storageKey));
     if(removedKeys.some(key=>!uuid.test(key)))throw new ArticleReviewError('INVALID');
     if(removedKeys.length){const folder=join(directory,'deletion-journal');await mkdir(folder,{recursive:true,mode:0o700});journal=join(folder,`${randomUUID()}.json`);const file=await open(journal,'wx',0o600);try{await file.writeFile(JSON.stringify({articleId:id,keys:removedKeys}));await file.sync()}finally{await file.close()}}
     for(const item of unreferenced)await conn.execute('DELETE FROM article_media WHERE id=? AND article_id=?',[item.id,id]);
     if(!published)await conn.execute('DELETE FROM articles WHERE id=?',[id]);
    }
    committing=true;await conn.commit();
   }catch(error){if(committing)throw new ArticleReviewError('OUTCOME_UNCERTAIN');try{await conn.rollback()}catch{throw new ArticleReviewError('OUTCOME_UNCERTAIN')}if(journal)await unlink(journal).catch(()=>{});if((error as {code?:string}).code==='ER_DUP_ENTRY'&&(error as {message?:string}).message?.includes('articles_slug_key_unique'))throw new ArticleReviewError('CONFLICT');throw error}}finally{conn.release()}
   if(action==='approve')return {status:'published' as const};
   let cleanupComplete=true;
   for(const key of removedKeys)try{const [refs]=await pool.execute<RowDataPacket[]>('SELECT id FROM article_media WHERE storage_key=? LIMIT 1',[key]);if(!refs.length)await storage.discard(key)}catch{cleanupComplete=false}
   if(cleanupComplete&&journal)try{await unlink(journal)}catch{cleanupComplete=false}
   return {status:'deleted' as const,cleanupComplete};
  }
 };
}
export type ArticleReviewService=ReturnType<typeof createArticleReviewService>;
