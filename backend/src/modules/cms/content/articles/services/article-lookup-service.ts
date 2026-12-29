import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';

type Actor={userId:string;sessionId:string};
export class ArticleLookupForbidden extends Error {}
export function isArticleSlug(value:unknown):value is string {
  return typeof value==='string'&&value.length<=200&&/^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/.test(value);
}

/** Read-only lookup, with current session, admin membership and grant checked inside the transaction.
 * Availability is advisory; future writes must reserve the exact same slug key via a unique index. */
export function createArticleLookupService(pool:Pool) {
  async function authorized<T>(actor:Actor,read:(conn:PoolConnection)=>Promise<T>):Promise<T> {
    const conn=await pool.getConnection();
    try {
      await conn.beginTransaction();
      try {
        const [ownerLock]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');
        if(ownerLock.length!==1)throw new ArticleLookupForbidden();
        const [allowed]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
          WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
          AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
            OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
              AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:update'))) FOR UPDATE`,[actor.userId,actor.sessionId]);
        if(!allowed.length)throw new ArticleLookupForbidden();
        const value=await read(conn);await conn.commit();return value;
      }catch(error){await conn.rollback();throw error}
    }finally{conn.release()}
  }
  return {
    slugAvailable(actor:Actor,slug:string) {
      if(!isArticleSlug(slug))throw new TypeError('Invalid slug');
      return authorized(actor,async conn=>{
        const [rows]=await conn.execute<RowDataPacket[]>('SELECT id FROM articles WHERE slug_key=? LIMIT 1',[Buffer.from(slug,'utf8')]);
        return {available:rows.length===0};
      });
    },
    related(actor:Actor,query:string,after:string|null) {
      return authorized(actor,async conn=>{
        const safeQuery=query.replace(/[!%_]/g,value=>`!${value}`);
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT a.id,r.title,u.display_name AS authorName
          FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id AND r.article_id=a.id
          JOIN users u ON u.id=a.author_id
          WHERE a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL
          AND (?='' OR r.title LIKE CONCAT('%',?,'%') ESCAPE '!' OR r.description LIKE CONCAT('%',?,'%') ESCAPE '!')
          AND (? IS NULL OR a.id > ?) ORDER BY a.id ASC LIMIT 21`,[query,safeQuery,safeQuery,after,after]);
        const more=rows.length>20,items=rows.slice(0,20).map(row=>({id:String(row.id),title:String(row.title??''),authorName:String(row.authorName??'')}));
        return {items,nextCursor:more?items[items.length-1].id:null};
      });
    }
  };
}
export type ArticleLookupService=ReturnType<typeof createArticleLookupService>;
