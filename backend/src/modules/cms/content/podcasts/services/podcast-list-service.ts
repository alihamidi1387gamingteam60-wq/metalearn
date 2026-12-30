import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { countPublicPodcasts, listPodcastMetadata, type PodcastView } from '../repositories/podcast-list-repository.js';
import { PODCAST_GRANTS } from '../policies/podcast-policy.js';

export class PodcastAccessError extends Error {}
type Actor = {userId:string;sessionId:string};
const required:Record<PodcastView,string>={mine:PODCAST_GRANTS.create,working:PODCAST_GRANTS.create,queue:PODCAST_GRANTS.review,all:PODCAST_GRANTS.all,related:PODCAST_GRANTS.create};
/** Revalidate the active session, role and current grant while holding the shared access lock. */
export function createPodcastListService(pool:Pool) {
  async function authorizedRead<T>(actor:Actor,permission:string,read:(conn:PoolConnection)=>Promise<T>,view?:PodcastView):Promise<T> {
    const conn=await pool.getConnection();
    try {
      await conn.beginTransaction();
      try {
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
            AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[permission,actor.userId,actor.sessionId]);
          if(!admin.length) {
            if(view==='mine' || view==='working' || view==='related') {
              const [self]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
                WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
              if(!self.length)throw new PodcastAccessError();
            } else if(view==='all') {
              const [editors]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin' JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission IN ('podcasts:edit-others','podcasts:delete') WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
              if(!editors.length)throw new PodcastAccessError();
            } else throw new PodcastAccessError();
          }
        }
        const result=await read(conn);await conn.commit();return result;
      } catch(error) {await conn.rollback();throw error;}
    } finally {conn.release();}
  }
  return {
    async list(actor:Actor,view:PodcastView,after:string|null,query='') {
      return authorizedRead(actor,required[view],async conn=>{
        const result=await listPodcastMetadata(conn,view,actor.userId,after,query);
        const totalPublished=await countPublicPodcasts(conn);
        return {...result,totalPublished};
      },view);
    },
    async countQueue(actor:Actor) {
      return authorizedRead(actor,PODCAST_GRANTS.review,async conn=>{
        const [rows]=await conn.execute<RowDataPacket[]>("SELECT COUNT(*) AS total FROM podcast_working_copies w JOIN podcasts p ON p.id=w.podcast_id WHERE w.status='pending' AND p.author_id<>? AND (w.submitted_by IS NULL OR w.submitted_by<>?)",[actor.userId,actor.userId]);
        return Number(rows[0].total);
      });
    }
  };
}
export type PodcastListService=ReturnType<typeof createPodcastListService>;
