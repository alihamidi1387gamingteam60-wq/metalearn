import { randomUUID } from 'node:crypto';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { lockStaffAction, type StaffActor } from './staff-authorization.js';

interface SessionRow extends RowDataPacket { id:string; user_agent:string|null; last_seen_at:Date; }
interface TargetRow extends RowDataPacket { display_name:string; }
type Result<T> = {status:'ok';data:T} | {status:'unauthorized'|'not_found'|'conflict'};

/** Both reads and writes revalidate the principal and target under transaction locks. */
async function authorize(conn:PoolConnection, actor:StaffActor, target:string, staff:boolean) {
  if (staff) {
    const visible=await lockStaffAction(conn,actor,target,'users:read');
    return visible==='ok' ? lockStaffAction(conn,actor,target,'users:sessions:revoke') : visible;
  }
  const [owner]=await conn.execute<RowDataPacket[]>("SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
  if(owner.length!==1)return 'unauthorized' as const;
  const [targetRows]=await conn.execute<TargetRow[]>('SELECT display_name FROM users WHERE id=? FOR UPDATE',[target]);
  return targetRows.length===1?'ok' as const:'not_found' as const;
}

export function createUserSessions(pool:Pool) {
  async function transaction<T>(fn:(conn:PoolConnection)=>Promise<Result<T>>):Promise<Result<T>> {
    const conn=await pool.getConnection();
    try { await conn.beginTransaction();try {const result=await fn(conn);if(result.status==='ok')await conn.commit();else await conn.rollback();return result;}catch(error){try{await conn.rollback()}catch{}throw error;} }
    finally {conn.release()}
  }
  return {
    list(actor:StaffActor,target:string,staff:boolean,after:string|null) {
      return transaction(async conn=>{
        const allowed=await authorize(conn,actor,target,staff);if(allowed!=='ok')return {status:allowed};
        const [rows]=await conn.execute<SessionRow[]>("SELECT id, user_agent, last_seen_at FROM auth_sessions WHERE user_id=? AND status='active' AND expires_at>UTC_TIMESTAMP(3) AND (? IS NULL OR id>?) ORDER BY id LIMIT 8",[target,after,after]);
        const page=rows.slice(0,7);
        return {status:'ok',data:{items:page.map(row=>({id:row.id,userAgent:row.user_agent,lastRefreshAt:row.last_seen_at,current:row.id===actor.sessionId})),nextCursor:rows.length>7?page[page.length-1].id:null}};
      });
    },
    revoke(actor:StaffActor,target:string,staff:boolean,sessionId:string,confirmName:string) {
      return transaction(async conn=>{
        const allowed=await authorize(conn,actor,target,staff);if(allowed!=='ok')return {status:allowed};
        if(sessionId===actor.sessionId)return {status:'conflict'};
        const [targetRows]=await conn.execute<TargetRow[]>('SELECT display_name FROM users WHERE id=? FOR UPDATE',[target]);
        if(!targetRows[0])return {status:'not_found'};
        if(targetRows[0].display_name!==confirmName)return {status:'conflict'};
        const [sessions]=await conn.execute<SessionRow[]>("SELECT id FROM auth_sessions WHERE id=? AND user_id=? AND status='active' AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE",[sessionId,target]);
        if(!sessions[0])return {status:'not_found'};
        await conn.execute('UPDATE refresh_tokens SET revoked_at=COALESCE(revoked_at, UTC_TIMESTAMP(3)) WHERE session_id=?',[sessionId]);
        await conn.execute("UPDATE auth_sessions SET status='revoked', revoked_at=COALESCE(revoked_at, UTC_TIMESTAMP(3)) WHERE id=? AND user_id=? AND id<>?",[sessionId,target,actor.sessionId]);
        await conn.execute('INSERT INTO access_audit (id, actor_id, target_id, action, changes, reason) VALUES (?, ?, ?, ?, ?, ?)',[randomUUID(),actor.userId,target,'session_revoked','{}',null]);
        return {status:'ok',data:null};
      });
    }
  };
}
