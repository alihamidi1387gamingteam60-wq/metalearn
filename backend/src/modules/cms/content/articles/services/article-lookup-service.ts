import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {parseDatetimeKeysetCursor} from '../../../../../support/datetime-keyset-cursor.js';
import {parseArticleRevisionContent} from './article-revision-content.js';

type Actor={userId:string;sessionId:string};
export class ArticleLookupForbidden extends Error {}
export function isArticleSlug(value:unknown,maxLength=100):value is string {
  return typeof value==='string'&&value.length<=maxLength&&/^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/.test(value);
}

const reviewablePending="a.working_status='pending' AND a.author_id<>? AND (a.submitted_by IS NULL OR a.submitted_by<>?)";
const ownPending="a.working_status='pending' AND (a.submitted_by=? OR (a.submitted_by IS NULL AND a.author_id=?))";

/** Read-only article lists and lookups, with session, membership and grants checked inside the transaction.
 * Availability is advisory; future writes must reserve the exact same slug key via a unique index. */
export function createArticleLookupService(pool:Pool) {
  async function authorized<T>(actor:Actor,read:(conn:PoolConnection,isOwner:boolean,canReview:boolean)=>Promise<T>,scope:'create'|'edit'|'mine'|'all'|'queue'|'stats'='create'):Promise<T> {
    const conn=await pool.getConnection();
    try {
      await conn.beginTransaction();
      try {
        const [ownerLock]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');
        if(ownerLock.length!==1)throw new ArticleLookupForbidden();
        const [allowed]=await conn.execute<RowDataPacket[]>(`SELECT u.id, EXISTS(SELECT 1 FROM admin_permission_grants review_grant WHERE review_grant.user_id=u.id AND review_grant.permission='articles:approve') AS canReview FROM users u JOIN auth_sessions s ON s.user_id=u.id
          WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
          AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
            OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
              AND EXISTS(SELECT 1 FROM admin_permission_grants access_grant WHERE access_grant.user_id=u.id AND access_grant.permission IN ('articles:update','articles:approve','articles:edit-others','articles:delete'))
              AND (? IN ('mine','edit') OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND ((? IN ('create','all','stats') AND g.permission='articles:update') OR (? IN ('all','stats') AND g.permission IN ('articles:edit-others','articles:delete')) OR (? IN ('queue','stats') AND g.permission='articles:approve')))) )) FOR UPDATE`,[actor.userId,actor.sessionId,scope,scope,scope,scope]);
        if(!allowed.length)throw new ArticleLookupForbidden();
        const isOwner=String(ownerLock[0].user_id).toLowerCase()===actor.userId.toLowerCase();
        const value=await read(conn,isOwner,isOwner||Number(allowed[0].canReview)===1);await conn.commit();return value;
      }catch(error){await conn.rollback();throw error}
    }finally{conn.release()}
  }
  return {
    stats(actor:Actor) {
      return authorized(actor,async conn=>{const [rows]=await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM articles WHERE published_revision_id IS NOT NULL AND published_at IS NOT NULL');const total=Number(rows[0].total);if(!Number.isSafeInteger(total)||total<0)throw new Error('Invalid article statistics');return {total}},'stats');
    },
    list(actor:Actor,view:'mine'|'all',query:string,after:string|null) {
      if(view!=='mine'&&view!=='all')throw new TypeError('Invalid view');
      const cursor=after?parseDatetimeKeysetCursor(after):null;
      if(after&&!cursor)throw new TypeError('Invalid cursor');
      return authorized(actor,async (conn,isOwner,canReview)=>{
        const values:(string|number)[]=[];
        if(view==='mine')values.push(actor.userId);
        const escaped=query.replace(/[!%_]/g,value=>`!${value}`);
        if(query)values.push(`%${escaped}%`,`%${escaped}%`);
        if(cursor)values.push(cursor.createdAt,cursor.createdAt,cursor.id);
        values.push(8);
        const [rows]=await conn.query<RowDataPacket[]>(`SELECT a.id,a.author_id AS authorId,a.published_revision_id AS revisionId,a.working_revision_id AS workingRevisionId,a.working_status AS workingStatus,a.submitted_by AS workingSubmitter,r.title,u.display_name AS authorName,
          DATE_FORMAT(a.published_at, '%Y-%m-%d %H:%i:%s.%f') AS sortPublished
          FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
          JOIN users u ON u.id=a.author_id
          WHERE a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL
          ${view==='mine'?'AND a.author_id=?':''}
          ${query?"AND (r.title LIKE ? ESCAPE '!' OR r.description LIKE ? ESCAPE '!')":''}
          ${cursor?'AND (a.published_at < ? OR (a.published_at = ? AND a.id < ?))':''}
          ORDER BY a.published_at DESC,a.id DESC LIMIT ?`,values);
        const [counts]=await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM articles WHERE published_revision_id IS NOT NULL AND published_at IS NOT NULL');
        const page=rows.slice(0,7);
        return {items:page.map(row=>{
          const own=String(row.authorId).toLowerCase()===actor.userId.toLowerCase();
          const submitted=row.workingSubmitter?String(row.workingSubmitter).toLowerCase()===actor.userId.toLowerCase():own;
          const locked=!!row.workingRevisionId&&(row.workingStatus==='pending'||!submitted);
          const pendingSource=row.workingStatus==='pending'?(isOwner?'queue':submitted?'my-queue':canReview&&!own?'queue':null):null;
          return {id:String(row.id),title:String(row.title??''),authorName:String(row.authorName??''),isOwn:own,revisionId:String(row.revisionId),workingRevisionId:row.workingRevisionId??null,workingStatus:row.workingStatus??null,editLocked:locked,pendingSource};
        }),
          nextCursor:rows.length>7?`${page[page.length-1].sortPublished}~${page[page.length-1].id}`:null,totalPublished:Number(counts[0].total)};
      },view);
    },
    /** One scoped revision for the shared details screen; never return working data as published. */
    detail(actor:Actor,id:string,view:'published'|'own-pending') {
      return authorized(actor,async conn=>{
        const pending=view==='own-pending';
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,a.slug,a.author_id AS authorId,a.working_revision_id AS workingRevisionId,u.display_name AS authorName,
          r.id AS revisionId,r.title,r.description,r.content_json AS contentJson,r.tags_json AS tagsJson,r.cover_media_id AS coverId,
          DATE_FORMAT(a.published_at,'%Y-%m-%dT%H:%i:%s.%fZ') AS publishedAt
          FROM articles a JOIN article_revisions r ON r.article_id=a.id AND r.id=${pending?'a.working_revision_id':'a.published_revision_id'}
          JOIN users u ON u.id=a.author_id WHERE a.id=? AND ${pending?ownPending:"a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL AND (a.author_id=? OR EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=?) OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=? AND g.permission IN ('articles:update','articles:approve','articles:edit-others','articles:delete')))"}`,
          pending?[id,actor.userId,actor.userId]:[id,actor.userId,actor.userId,actor.userId]);
        if(rows.length!==1)return null;const row=rows[0];
        if(typeof row.contentJson!=='string'||row.contentJson.length>1024*1024||typeof row.tagsJson!=='string'||row.tagsJson.length>20000)throw new Error('Invalid article data');
        const revisionContent=parseArticleRevisionContent(row.contentJson);
        const [related]=await conn.execute<RowDataPacket[]>(`SELECT ar.related_article_id AS id,r.title,r.cover_media_id AS coverId,u.display_name AS authorName FROM article_related ar
          LEFT JOIN articles a ON a.id=ar.related_article_id AND a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL
          LEFT JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id LEFT JOIN users u ON u.id=a.author_id
          WHERE ar.revision_id=? AND ar.article_id=? ORDER BY ar.position`,[row.revisionId,id]);
        return {id:String(row.id),revisionId:String(row.revisionId),workingRevisionId:pending?null:(row.workingRevisionId??null),title:String(row.title??''),description:String(row.description??''),slug:String(pending?(revisionContent.proposedSlug??row.slug??''):(row.slug??'')),authorName:String(row.authorName??''),coverId:row.coverId??null,publishedAt:row.publishedAt??null,tags:JSON.parse(row.tagsJson),content:revisionContent.content,related:related.map(item=>({id:String(item.id),title:item.title??null,authorName:item.authorName??null,coverId:item.coverId??null}))};
      },view==='own-pending'?'mine':'edit');
    },
    queue(actor:Actor,after:string|null) {
      const cursor=after?parseDatetimeKeysetCursor(after):null;
      if(after&&!cursor)throw new TypeError('Invalid cursor');
      return authorized(actor,async (conn,isOwner)=>{
        const values:(string|number)[]=isOwner?[]:[actor.userId,actor.userId];
        if(cursor)values.push(cursor.createdAt,cursor.createdAt,cursor.id);
        values.push(8);
        const [rows]=await conn.query<RowDataPacket[]>(`SELECT a.id,a.author_id AS authorId,a.submitted_by AS submitterId,r.title,u.display_name AS authorName,
          DATE_FORMAT(r.created_at, '%Y-%m-%d %H:%i:%s.%f') AS sortCreated,
          (a.published_revision_id IS NOT NULL) AS isEdit
          FROM articles a JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          JOIN users u ON u.id=a.author_id
          WHERE ${isOwner?"a.working_status='pending'":reviewablePending}
          ${cursor?'AND (r.created_at < ? OR (r.created_at = ? AND a.id < ?))':''}
          ORDER BY r.created_at DESC,a.id DESC LIMIT ?`,values);
        const [counts]=await conn.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM articles a
          JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          WHERE ${isOwner?"a.working_status='pending'":reviewablePending}`,isOwner?[]:[actor.userId,actor.userId]);
        const page=rows.slice(0,7);
        return {items:page.map(row=>({id:String(row.id),title:String(row.title??''),authorName:String(row.authorName??''),isOwn:String(row.authorId).toLowerCase()===actor.userId.toLowerCase()||String(row.submitterId??'').toLowerCase()===actor.userId.toLowerCase(),isEdit:!!row.isEdit})),
          nextCursor:rows.length>7?`${page[page.length-1].sortCreated}~${page[page.length-1].id}`:null,totalQueue:Number(counts[0].total)};
      },'queue');
    },
    countQueue(actor:Actor) {
      return authorized(actor,async (conn,isOwner)=>{
        const [rows]=await conn.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM articles a
          JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          WHERE ${isOwner?"a.working_status='pending'":reviewablePending}`,isOwner?[]:[actor.userId,actor.userId]);
        const count=Number(rows[0]?.total);if(!Number.isSafeInteger(count)||count<0)throw new Error('Invalid article queue count');return {count};
      },'queue');
    },
    /** Only submissions made by this actor (or legacy submissions without a submitter). */
    ownQueue(actor:Actor,after:string|null) {
      const cursor=after?parseDatetimeKeysetCursor(after):null;
      if(after&&!cursor)throw new TypeError('Invalid cursor');
      return authorized(actor,async conn=>{
        const values:(string|number)[]=[actor.userId,actor.userId];
        if(cursor)values.push(cursor.createdAt,cursor.createdAt,cursor.id);
        values.push(8);
        const [rows]=await conn.query<RowDataPacket[]>(`SELECT a.id,a.author_id AS authorId,r.title,u.display_name AS authorName,
          DATE_FORMAT(r.created_at, '%Y-%m-%d %H:%i:%s.%f') AS sortCreated,
          (a.published_revision_id IS NOT NULL) AS isEdit
          FROM articles a JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          JOIN users u ON u.id=a.author_id
          WHERE ${ownPending}
          ${cursor?'AND (r.created_at < ? OR (r.created_at = ? AND a.id < ?))':''}
          ORDER BY r.created_at DESC,a.id DESC LIMIT ?`,values);
        const page=rows.slice(0,7);
        return {items:page.map(row=>({id:String(row.id),title:String(row.title??''),authorName:String(row.authorName??''),isOwn:row.authorId===actor.userId,isEdit:!!row.isEdit})),
          nextCursor:rows.length>7?`${page[page.length-1].sortCreated}~${page[page.length-1].id}`:null};
      },'mine');
    },
    drafts(actor:Actor,after:string|null) {
      const cursor=after?parseDatetimeKeysetCursor(after):null;if(after&&!cursor)throw new TypeError('Invalid cursor');
      return authorized(actor,async conn=>{
        const values:(string|number)[]=[actor.userId,actor.userId,actor.userId,actor.userId,actor.userId];if(cursor)values.push(cursor.createdAt,cursor.createdAt,cursor.id);values.push(8);
        const [rows]=await conn.query<RowDataPacket[]>(`SELECT a.id,a.working_status AS status,r.title,a.feedback,DATE_FORMAT(a.updated_at, '%Y-%m-%d %H:%i:%s.%f') AS sortUpdated
          FROM articles a JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          WHERE (a.author_id=? OR a.submitted_by=?) AND (a.submitted_by IS NULL OR a.submitted_by=?) AND (a.author_id=? OR EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=?) OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=a.submitted_by AND g.permission='articles:edit-others')) AND a.working_status IN ('draft','changes_requested')
          ${cursor?'AND (a.updated_at < ? OR (a.updated_at = ? AND a.id < ?))':''}
          ORDER BY a.updated_at DESC,a.id DESC LIMIT ?`,values);
        const page=rows.slice(0,7);return {items:page.map(row=>({id:String(row.id),title:String(row.title??''),status:String(row.status)})),nextCursor:rows.length>7?`${page[page.length-1].sortUpdated}~${page[page.length-1].id}`:null};
      },'edit');
    },
    draft(actor:Actor,id:string) {
      return authorized(actor,async conn=>{
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,a.slug,a.published_revision_id AS publishedRevisionId,a.working_revision_id AS revisionId,a.working_status AS status,a.feedback,r.title,r.description,r.tags_json AS tagsJson,r.content_json AS contentJson,r.cover_media_id AS coverId
          FROM articles a JOIN article_revisions r ON r.id=a.working_revision_id AND r.article_id=a.id
          WHERE a.id=? AND (a.author_id=? OR a.submitted_by=?) AND (a.submitted_by IS NULL OR a.submitted_by=?) AND (a.author_id=? OR EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=?) OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=a.submitted_by AND g.permission='articles:edit-others')) AND a.working_status IN ('draft','changes_requested')`,[id,actor.userId,actor.userId,actor.userId,actor.userId,actor.userId]);
        if(rows.length!==1)return null;const row=rows[0];
        if(typeof row.contentJson!=='string'||row.contentJson.length>1024*1024||typeof row.tagsJson!=='string'||row.tagsJson.length>20000)throw new Error('Invalid draft data');
        const revisionContent=parseArticleRevisionContent(row.contentJson);
        const [related]=await conn.execute<RowDataPacket[]>(`SELECT ar.related_article_id AS id,r.title,u.display_name AS authorName FROM article_related ar
          LEFT JOIN articles a ON a.id=ar.related_article_id AND a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL LEFT JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
          LEFT JOIN users u ON u.id=a.author_id WHERE ar.revision_id=? AND ar.article_id=? ORDER BY ar.position`,[row.revisionId,id]);
        return {id:String(row.id),revisionId:String(row.revisionId),publishedRevisionId:row.publishedRevisionId??null,status:String(row.status),feedback:row.feedback??null,title:row.title??'',description:row.description??'',slug:revisionContent.proposedSlug??row.slug??'',tags:JSON.parse(row.tagsJson),content:revisionContent.content,coverId:row.coverId??null,related:related.map(item=>({id:String(item.id),title:typeof item.title==='string'?item.title:'مقاله در دسترس نیست',authorName:typeof item.authorName==='string'?item.authorName:''}))};
      },'edit');
    },
    edit(actor:Actor,id:string) {
      return authorized(actor,async conn=>{
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,a.slug,a.published_revision_id AS publishedRevisionId,a.working_revision_id AS workingRevisionId,a.working_status AS status,a.feedback,r.id AS revisionId,r.title,r.description,r.tags_json AS tagsJson,r.content_json AS contentJson,r.cover_media_id AS coverId
          FROM articles a JOIN article_revisions r ON r.id=COALESCE(a.working_revision_id,a.published_revision_id) AND r.article_id=a.id
          WHERE a.id=? AND (a.author_id=? OR EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=?) OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=? AND g.permission='articles:edit-others')) AND a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL AND (a.working_revision_id IS NULL OR (a.working_status IN ('draft','changes_requested') AND (a.submitted_by=? OR (a.submitted_by IS NULL AND a.author_id=?))))`,[id,actor.userId,actor.userId,actor.userId,actor.userId,actor.userId]);
        if(rows.length!==1)return null;const row=rows[0];
        if(typeof row.contentJson!=='string'||typeof row.tagsJson!=='string'||row.tagsJson.length>20000)throw new Error('Invalid article data');
        const revisionContent=parseArticleRevisionContent(row.contentJson);
        const [related]=await conn.execute<RowDataPacket[]>(`SELECT ar.related_article_id AS id,r.title,u.display_name AS authorName FROM article_related ar
          LEFT JOIN articles a ON a.id=ar.related_article_id AND a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL LEFT JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
          LEFT JOIN users u ON u.id=a.author_id WHERE ar.revision_id=? AND ar.article_id=? ORDER BY ar.position`,[row.revisionId,id]);
        return {id:String(row.id),revisionId:String(row.revisionId),publishedRevisionId:String(row.publishedRevisionId),workingRevisionId:row.workingRevisionId??null,status:row.status??'published',feedback:row.feedback??null,title:row.title??'',description:row.description??'',slug:revisionContent.proposedSlug??row.slug??'',tags:JSON.parse(row.tagsJson),content:revisionContent.content,coverId:row.coverId??null,related:related.map(item=>({id:String(item.id),title:typeof item.title==='string'?item.title:'مقاله در دسترس نیست',authorName:typeof item.authorName==='string'?item.authorName:''}))};
      },'edit');
    },
    slugAvailable(actor:Actor,slug:string) {
      if(!isArticleSlug(slug))throw new TypeError('Invalid slug');
      return authorized(actor,async conn=>{
        const [rows]=await conn.execute<RowDataPacket[]>('SELECT id FROM articles WHERE slug_key=? LIMIT 1',[Buffer.from(slug,'utf8')]);
        return {available:rows.length===0};
      },'edit');
    },
    related(actor:Actor,query:string,after:string|null,excludeId:string|null=null) {
      return authorized(actor,async conn=>{
        const safeQuery=query.replace(/[!%_]/g,value=>`!${value}`);
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,r.title,u.display_name AS authorName
          FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
          JOIN users u ON u.id=a.author_id
          WHERE a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL
          AND (?='' OR r.title LIKE CONCAT('%',?,'%') ESCAPE '!' OR r.description LIKE CONCAT('%',?,'%') ESCAPE '!')
          AND (? IS NULL OR a.id<>?) AND (? IS NULL OR a.id > ?) ORDER BY a.id ASC LIMIT 8`,[query,safeQuery,safeQuery,excludeId,excludeId,after,after]);
        const more=rows.length>7,items=rows.slice(0,7).map(row=>({id:String(row.id),title:String(row.title??''),authorName:String(row.authorName??'')}));
        return {items,nextCursor:more?items[items.length-1].id:null};
      },'edit');
    }
  };
}
export type ArticleLookupService=ReturnType<typeof createArticleLookupService>;
