import type {Pool,RowDataPacket} from 'mysql2/promise';
import {createArticleImageStorage,DEFAULT_ARTICLE_IMAGE_DIR} from './article-image-storage.js';

type Actor={userId:string;sessionId:string};
/** A media key is looked up only through a revision and never accepted from a client. */
export function createArticleMediaService(pool:Pool,directory=DEFAULT_ARTICLE_IMAGE_DIR) {
 const storage=createArticleImageStorage(directory);
 const membership=`(r.cover_media_id=m.id OR EXISTS(SELECT 1 FROM article_revision_media rm WHERE rm.revision_id=r.id AND rm.article_id=a.id AND rm.media_id=m.id))`;
 return {
  async published(id:string) {
   const [rows]=await pool.execute<RowDataPacket[]>(`SELECT m.storage_key AS storageKey FROM article_media m JOIN articles a ON a.id=m.article_id
    JOIN article_revisions r ON r.article_id=a.id AND r.id=a.published_revision_id
    WHERE m.id=? AND a.published_at IS NOT NULL AND ${membership} LIMIT 1`,[id]);
   return rows.length===1?storage.read(String(rows[0].storageKey)):null;
  },
  async working(actor:Actor,id:string) {
   const [rows]=await pool.execute<RowDataPacket[]>(`SELECT m.storage_key AS storageKey FROM article_media m JOIN articles a ON a.id=m.article_id
    JOIN article_revisions r ON r.article_id=a.id AND r.id=a.working_revision_id
    JOIN users u ON u.id=? AND u.account_status='active' JOIN auth_sessions s ON s.user_id=u.id AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
    WHERE m.id=? AND ${membership} AND (
      ((a.author_id=u.id OR a.submitted_by=u.id) AND
        (a.working_status<>'pending' OR a.submitted_by=u.id OR (a.submitted_by IS NULL AND a.author_id=u.id) OR EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)) AND
        (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
         OR (EXISTS(SELECT 1 FROM user_role_assignments x WHERE x.user_id=u.id AND x.role_id='admin')
          AND EXISTS(SELECT 1 FROM admin_permission_grants access_grant WHERE access_grant.user_id=u.id AND access_grant.permission IN ('articles:update','articles:approve','articles:edit-others','articles:delete'))
          AND (a.author_id=u.id OR EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:edit-others')))))
      OR (a.working_status='pending' AND a.author_id<>u.id AND (a.submitted_by IS NULL OR a.submitted_by<>u.id)
        AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
         OR (EXISTS(SELECT 1 FROM user_role_assignments x WHERE x.user_id=u.id AND x.role_id='admin')
          AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='articles:approve'))))) LIMIT 1`,[actor.userId,actor.sessionId,id]);
   return rows.length===1?storage.read(String(rows[0].storageKey)):null;
  }
 };
}
export type ArticleMediaService=ReturnType<typeof createArticleMediaService>;
