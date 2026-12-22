import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import { lockStaffAction } from './staff-authorization.js';

type Actor = { userId:string; sessionId:string };
interface Target extends RowDataPacket { display_name:string; avatar_photo_key:string|null }

/** Delete only explicitly-owned, currently implemented records. Unknown foreign keys fail closed. */
export function createUserDeletion(pool:Pool, photos?:Pick<AvatarPhotos, 'remove'>) {
  return async (actor:Actor, id:string, confirmedName:string, staff=false) => {
    const conn=await pool.getConnection();
    try {
      await conn.beginTransaction();
      try {
        if (staff) {
          const allowed=await lockStaffAction(conn,actor,id,'users:delete');
          if (allowed!=='ok') { await conn.rollback(); return allowed; }
        } else {
          const [owner]=await conn.execute<RowDataPacket[]>("SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
          if(owner.length!==1) { await conn.rollback(); return 'unauthorized' as const; }
        }
        if(actor.userId===id) { await conn.rollback(); return 'conflict' as const; }
        const [users]=await conn.execute<Target[]>('SELECT display_name, avatar_photo_key FROM users WHERE id=? FOR UPDATE',[id]);
        if(!users.length) { await conn.rollback(); return 'not_found' as const; }
        if(users[0].display_name!==confirmedName) { await conn.rollback(); return 'conflict' as const; }
        if(users[0].avatar_photo_key && !photos) throw new Error('Photo storage unavailable');

        // Delete dependants before parents. Data for other users is not removed unless an
        // audit row names this user as actor or target, per the requested erasure policy.
        const statements:[string,string[]][] = [
          ["DELETE g FROM google_pending_registrations g JOIN external_identities e ON e.provider_subject=g.subject AND e.provider='google' WHERE e.user_id=?",[id]],
          ['DELETE FROM registration_flows WHERE user_id=?',[id]],
          ['DELETE FROM recovery_flows WHERE user_id=?',[id]],
          ['DELETE FROM password_reset_grants WHERE user_id=?',[id]],
          ['DELETE FROM auth_challenges WHERE user_id=?',[id]],
          ['DELETE FROM pending_contacts WHERE user_id=?',[id]],
          ['DELETE FROM security_notifications WHERE user_id=?',[id]],
          ['DELETE r FROM refresh_tokens r JOIN auth_sessions s ON s.id=r.session_id WHERE s.user_id=?',[id]],
          ['DELETE FROM auth_sessions WHERE user_id=?',[id]],
          ['DELETE FROM admin_permission_grants WHERE user_id=?',[id]],
          ['DELETE FROM admin_access WHERE user_id=?',[id]],
          ['DELETE FROM access_audit WHERE actor_id=? OR target_id=?',[id,id]],
          ['DELETE FROM demo_wallet_entries WHERE user_id=?',[id]],
          ['DELETE FROM user_role_assignments WHERE user_id=?',[id]],
          ['DELETE FROM password_credentials WHERE user_id=?',[id]],
          ['DELETE FROM external_identities WHERE user_id=?',[id]],
          ['DELETE FROM user_contacts WHERE user_id=?',[id]],
          ['DELETE FROM users WHERE id=?',[id]]
        ];
        for(const [sql,args] of statements) await conn.execute(sql,args);
        // DB and filesystem have no shared transaction: remove only after SQL succeeds,
        // before commit. A later commit failure may leave the account without its photo;
        // remove is idempotent so the operator can retry. Never claim success on an error.
        if(users[0].avatar_photo_key) await photos!.remove(users[0].avatar_photo_key);
        await conn.commit(); return 'ok' as const;
      } catch(error) { try { await conn.rollback(); } catch {} throw error; }
    } finally { conn.release(); }
  };
}
