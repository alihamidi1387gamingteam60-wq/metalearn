import type { Pool, RowDataPacket } from 'mysql2/promise';
import { countPublicPodcasts, listPodcastMetadata, type PodcastView } from '../repositories/podcast-list-repository.js';
import { PODCAST_GRANTS } from '../policies/podcast-policy.js';

export class PodcastAccessError extends Error {}
type Actor = {userId:string;sessionId:string};
const required:Record<PodcastView,string>={mine:PODCAST_GRANTS.create,working:PODCAST_GRANTS.create,queue:PODCAST_GRANTS.review,all:PODCAST_GRANTS.all,related:PODCAST_GRANTS.create};
/** Revalidate membership, active session and current grant in the same transaction as the read. */
export function createPodcastListService(pool:Pool) {
  return {
    async list(actor:Actor,view:PodcastView,after:string|null,query='') {
      const conn=await pool.getConnection();
      try {
        await conn.beginTransaction();
        try {
          // Shared lock order with access-management prevents permission changes during this read.
          const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
          if(owners.length!==1)throw new PodcastAccessError();
          const [owner]=await conn.execute<RowDataPacket[]>(`SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id
            JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND u.id=? AND s.id=?
            AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
          if(!owner.length) {
            const [admin]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
              JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
              JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission=?
              WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active'
              AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[required[view],actor.userId,actor.sessionId]);
            if(!admin.length)throw new PodcastAccessError();
          }
          const result=await listPodcastMetadata(conn,view,actor.userId,after,query);
          const totalPublished=await countPublicPodcasts(conn);
          await conn.commit();return {...result,totalPublished};
        } catch(error) {await conn.rollback();throw error;}
      } finally {conn.release();}
    }
  };
}
export type PodcastListService=ReturnType<typeof createPodcastListService>;
