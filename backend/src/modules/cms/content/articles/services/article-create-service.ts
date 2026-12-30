import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {parseArticleRevisionContent,serializeArticleEditContent} from './article-revision-content.js';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {consumeRateLimit} from '../../../../security/mysql-rate-limit.js';
import {createArticleImageStorage,DEFAULT_ARTICLE_IMAGE_DIR,InvalidArticleImage,type StoredArticleImage} from './article-image-storage.js';
import {InvalidArticleInput,validateArticleCreate} from '../validators/article-create-validator.js';

type Actor={userId:string;sessionId:string};
export class ArticleCreateError extends Error {constructor(public readonly code:'INVALID'|'FORBIDDEN'|'CONFIRMATION'|'SLUG_TAKEN'|'RELATED_UNAVAILABLE'|'CONFLICT'|'NO_CHANGES',options?:ErrorOptions){super(code,options)}}
export class ArticleCreateUncertain extends Error {}
/** Files are server-decoded and private; no key from a request reaches storage or SQL. */
export function createArticleCreateService(pool:Pool,rateKey:Buffer,directory=DEFAULT_ARTICLE_IMAGE_DIR) {
 const storage=createArticleImageStorage(directory);
 return {
  async allow(actor:Actor) {
   const [rows]=await pool.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
     WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
     AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
     OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
     AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission IN ('articles:update','articles:edit-others','articles:approve','articles:delete'))))`,[actor.userId,actor.sessionId]);
   if(rows.length!==1)return 'forbidden' as const;
   return await consumeRateLimit({pool,key:rateKey,scope:'article-create-user',identifier:actor.userId,max:120,windowMs:3600000,now:new Date()})?'ok' as const:'limited' as const;
  },
  async submit(actor:Actor,raw:unknown,cover:Buffer|null,images:Buffer[],options:{draft?:boolean;id?:string;revisionId?:string;edit?:{id:string;publishedRevisionId:string;workingRevisionId:string|null};review?:{id:string;revisionId:string}}={}) {
   const draft=options.draft===true,edit=options.edit,review=options.review;
   const validId=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
   if(review&&(!validId(review.id)||!validId(review.revisionId)||draft||edit||options.id||options.revisionId))throw new ArticleCreateError('INVALID');
   if(edit&&(!validId(edit.id)||!validId(edit.publishedRevisionId)||(edit.workingRevisionId!==null&&!validId(edit.workingRevisionId))||options.id||options.revisionId))throw new ArticleCreateError('INVALID');
   if(!!options.id!==!!options.revisionId||[options.id,options.revisionId].some(v=>v!==undefined&&!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)))throw new ArticleCreateError('INVALID');
   let data;try{data=validateArticleCreate(raw,images.length,draft)}catch(error){if(error instanceof InvalidArticleInput)throw new ArticleCreateError('INVALID');throw error}
   if((cover!==null&&!Buffer.isBuffer(cover))||(!draft&&!cover)||!Array.isArray(images)||images.length>20||images.some(image=>!Buffer.isBuffer(image))||(cover?.length??0)+images.reduce((sum,image)=>sum+image.length,0)>50*1024*1024)throw new ArticleCreateError('INVALID');
   const staged:StoredArticleImage[]=[];let cleanupSafe=true;
   try {
    try {for(const file of [...(cover?[cover]:[]),...images])staged.push(await storage.save(file))}catch(error){if(error instanceof InvalidArticleImage)throw new ArticleCreateError('INVALID');throw error}
    const conn=await pool.getConnection();
    try {
     await conn.beginTransaction();let committing=false;
     try {
      const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');if(owners.length!==1)throw new ArticleCreateError('FORBIDDEN');
      const [actors]=await conn.execute<RowDataPacket[]>(`SELECT u.id,(EXISTS(SELECT 1 FROM platform_owner p WHERE p.singleton=1 AND p.user_id=u.id)) AS isOwner,
       EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:update') AS canCreate,
       EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:edit-others') AS canEditOthers,
       EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:approve') AS canReview
       FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
       AND (EXISTS(SELECT 1 FROM platform_owner p WHERE p.singleton=1 AND p.user_id=u.id) OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AND EXISTS(SELECT 1 FROM admin_permission_grants access_grant WHERE access_grant.user_id=u.id AND access_grant.permission IN ('articles:update','articles:approve','articles:edit-others','articles:delete')))) FOR UPDATE`,[actor.userId,actor.sessionId]);
      if(actors.length!==1)throw new ArticleCreateError('FORBIDDEN');const owner=Number(actors[0].isOwner)===1,canCreate=Number(actors[0].canCreate)===1,canEditOthers=Number(actors[0].canEditOthers)===1;
      if(!edit&&!review&&!options.id&&!owner&&!canCreate)throw new ArticleCreateError('FORBIDDEN');
      if(!draft&&data.confirmation!==((owner||review)?'تایید نهایی':'ارسال برای بررسی'))throw new ArticleCreateError('CONFIRMATION');
      let previousRevision:string|null=null, publishedRow:RowDataPacket|undefined;
      if(edit){
       const [existing]=await conn.execute<RowDataPacket[]>(`SELECT a.author_id AS authorId,a.working_revision_id AS revisionId,a.working_status AS status,a.submitted_by AS submitterId,a.published_revision_id AS publishedId,a.slug,r.title,r.description,r.tags_json AS tagsJson,r.content_json AS contentJson,r.cover_media_id AS coverId
        FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id WHERE a.id=? AND a.published_at IS NOT NULL FOR UPDATE`,[edit.id]);
       const row=existing[0];
       if(!row)throw new ArticleCreateError('CONFLICT');
       const own=String(row.authorId).toLowerCase()===actor.userId.toLowerCase();
       if(!owner&&!own&&!canEditOthers)throw new ArticleCreateError('FORBIDDEN');
       if(String(row.publishedId).toLowerCase()!==edit.publishedRevisionId.toLowerCase()||(row.revisionId??null)!==edit.workingRevisionId||(row.revisionId&&(!['draft','changes_requested'].includes(row.status)||(row.submitterId?String(row.submitterId).toLowerCase()!==actor.userId.toLowerCase():!own))))throw new ArticleCreateError('CONFLICT');
       publishedRow=row;previousRevision=row.revisionId??row.publishedId;
      }
      if(review){
       if(!owner&&Number(actors[0].canReview)!==1)throw new ArticleCreateError('FORBIDDEN');
       const [existing]=await conn.execute<RowDataPacket[]>(`SELECT a.author_id AS authorId,a.submitted_by AS submitterId,a.working_revision_id AS revisionId,a.working_status AS status
        FROM articles a WHERE a.id=? FOR UPDATE`,[review.id]);
       const row=existing[0];if(!row||row.status!=='pending'||String(row.revisionId).toLowerCase()!==review.revisionId.toLowerCase())throw new ArticleCreateError('CONFLICT');
       if(String(row.authorId).toLowerCase()===actor.userId.toLowerCase()||String(row.submitterId??'').toLowerCase()===actor.userId.toLowerCase())throw new ArticleCreateError('FORBIDDEN');
       previousRevision=String(row.revisionId);
      }
      if(options.id){const [existing]=await conn.execute<RowDataPacket[]>("SELECT author_id AS authorId,working_revision_id AS revisionId,working_status AS status,published_revision_id AS publishedId FROM articles WHERE id=? FOR UPDATE",[options.id]);const row=existing[0];if(!row||String(row.authorId).toLowerCase()!==actor.userId.toLowerCase()||row.publishedId||!['draft','changes_requested'].includes(row.status)||row.revisionId!==options.revisionId)throw new ArticleCreateError('CONFLICT');previousRevision=String(row.revisionId)}
      if((edit||review)&&data.related.some(value=>value.toLowerCase()===(edit?.id??review!.id).toLowerCase()))throw new ArticleCreateError('INVALID');
      for(const relatedId of [...data.related].sort()) {const [rows]=await conn.execute<RowDataPacket[]>('SELECT id FROM articles WHERE id=? AND published_revision_id IS NOT NULL AND published_at IS NOT NULL FOR UPDATE',[relatedId]);if(rows.length!==1)throw new ArticleCreateError('RELATED_UNAVAILABLE')}
      const id=edit?.id??review?.id??options.id??randomUUID(),revisionId=randomUUID(),offset=cover?1:0,inputs=[...(cover?[cover]:[]),...images];
      // Reuse byte-identical media from the locked previous revision: prevents WebP generation loss
      // and duplicate retained files on repeated saves, without trusting a client-provided media ID.
      const reused=new Map<number,string>();
      if(previousRevision){
       const [prior]=await conn.execute<RowDataPacket[]>(`SELECT m.id,m.storage_key AS storageKey,(m.id=r.cover_media_id) AS isCover
        FROM article_revisions r JOIN article_media m ON m.article_id=r.article_id AND (m.id=r.cover_media_id OR EXISTS
        (SELECT 1 FROM article_revision_media rm WHERE rm.revision_id=r.id AND rm.article_id=r.article_id AND rm.media_id=m.id))
        WHERE r.id IN (?,?) AND r.article_id=? ORDER BY (r.id=?) DESC,m.id`,[previousRevision,edit?.publishedRevisionId??previousRevision,id,edit?.publishedRevisionId??previousRevision]);
       const used=new Set<string>();
       for(const item of prior){const mediaId=String(item.id);if(used.has(mediaId))continue;const isCover=Number(item.isCover)===1;
        const indexes=inputs.map((_,index)=>index).filter(index=>!reused.has(index)&&(!!cover&&index===0)===isCover);if(!indexes.length)continue;
        const bytes=await storage.read(String(item.storageKey));if(!bytes)continue;const index=indexes.find(i=>inputs[i].equals(bytes));
        if(index!==undefined){reused.set(index,mediaId);used.add(mediaId);await storage.discard(staged[index].key)}
       }
      }
      const mediaIds=staged.map((_,index)=>reused.get(index)??randomUUID());
      const slug=data.slug||null,slugKey=slug?Buffer.from(slug,'utf8'):null;
      const document=JSON.parse(JSON.stringify(data.content,(key,value)=>key==='src'&&typeof value==='string'&&/^upload:\d+$/.test(value)?`article-media:${mediaIds[Number(value.slice(7))+offset]}`:value)) as Record<string,unknown>;
      if(edit&&publishedRow){
       const [related]=await conn.execute<RowDataPacket[]>('SELECT related_article_id AS id FROM article_related WHERE revision_id=? AND article_id=? ORDER BY position',[edit.publishedRevisionId,id]);
       let priorContent:unknown,priorTags:unknown;try{priorContent=parseArticleRevisionContent(String(publishedRow.contentJson)).content;priorTags=JSON.parse(String(publishedRow.tagsJson))}catch{throw new ArticleCreateError('CONFLICT')}
       if(data.title===publishedRow.title&&data.description===publishedRow.description&&data.slug===publishedRow.slug&&isDeepStrictEqual(data.tags,priorTags)&&isDeepStrictEqual(data.related,related.map(item=>String(item.id)))&&isDeepStrictEqual(document,priorContent)&&(cover?mediaIds[0]:null)===(publishedRow.coverId??null))throw new ArticleCreateError('NO_CHANGES');
      }
      if(review)await conn.execute('UPDATE articles SET slug=?,slug_key=? WHERE id=?',[slug,slugKey,id]);
      else if(edit){if(owner&&!draft)await conn.execute('UPDATE articles SET slug=?,slug_key=? WHERE id=?',[slug,slugKey,id])}
      else if(options.id)await conn.execute('UPDATE articles SET slug=?,slug_key=? WHERE id=?',[slug,slugKey,id]);
      else await conn.execute('INSERT INTO articles (id,author_id,slug,slug_key) VALUES (?,?,?,?)',[id,actor.userId,slug,slugKey]);
      for(const [index,file] of staged.entries())if(!reused.has(index))await conn.execute('INSERT INTO article_media (id,article_id,uploaded_by,storage_key,mime_type,byte_size,width,height) VALUES (?,?,?,?,?,?,?,?)',[mediaIds[index],id,actor.userId,file.key,file.mimeType,file.byteSize,file.width,file.height]);
      const content=(edit||review)?serializeArticleEditContent(document,data.slug):JSON.stringify(document);
      await conn.execute('INSERT INTO article_revisions (id,article_id,title,description,content_json,tags_json,cover_media_id,created_by) VALUES (?,?,?,?,?,?,?,?)',[revisionId,id,data.title,data.description,content,JSON.stringify(data.tags),cover?mediaIds[0]:null,actor.userId]);
      for(const mediaId of mediaIds.slice(offset))await conn.execute('INSERT INTO article_revision_media (revision_id,article_id,media_id) VALUES (?,?,?)',[revisionId,id,mediaId]);
      for(const [index,target] of data.related.entries())await conn.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[revisionId,id,index+1,target]);
      if(draft&&edit)await conn.execute("UPDATE articles SET working_revision_id=?,working_status='draft',feedback=NULL,reviewer_id=NULL,submitted_by=?,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?",[revisionId,actor.userId,id]);
      else if(draft)await conn.execute("UPDATE articles SET working_revision_id=?,working_status='draft',feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?",[revisionId,id]);
      else if(owner||review)await conn.execute('UPDATE articles SET published_revision_id=?,published_by=?,published_at=COALESCE(published_at,UTC_TIMESTAMP(3)),working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[revisionId,actor.userId,id]);
      else await conn.execute("UPDATE articles SET working_revision_id=?,working_status='pending',feedback=NULL,reviewer_id=NULL,submitted_by=?,submitted_at=UTC_TIMESTAMP(3),updated_at=UTC_TIMESTAMP(3) WHERE id=?",[revisionId,actor.userId,id]);
      committing=true;await conn.commit();return {id,revisionId,status:draft?'draft' as const:(owner||review)?'published' as const:'pending' as const};
     }catch(error){
      if(committing){cleanupSafe=false;throw new ArticleCreateUncertain('Commit outcome uncertain',{cause:error})}
      try{await conn.rollback()}catch(rollbackError){cleanupSafe=false;throw new ArticleCreateUncertain('Rollback outcome uncertain',{cause:rollbackError})}
      if((error as {code?:string}).code==='ER_DUP_ENTRY' && (error as {message?:string}).message?.includes('articles_slug_key_unique'))throw new ArticleCreateError('SLUG_TAKEN');
      throw error;
     }
    }finally{conn.release()}
   }catch(error){if(cleanupSafe)await Promise.all(staged.map(file=>storage.discard(file.key).catch(()=>{})));throw error}
  }
 };
}
export type ArticleCreateService=ReturnType<typeof createArticleCreateService>;
