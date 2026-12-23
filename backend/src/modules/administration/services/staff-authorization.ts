import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

export type StaffActor = { userId:string; sessionId:string };
type StaffAction = 'users:read' | 'users:contacts:read' | 'wallets:read' | 'users:suspend' | 'users:delete';

/** Caller owns a transaction. Serialize against owner-managed role/grant changes, then
 * lock and revalidate the actor, session, grant and target before a sensitive write. */
export async function lockStaffAction(conn:PoolConnection, actor:StaffActor, target:string, permission:StaffAction):Promise<'ok'|'unauthorized'|'not_found'> {
  const [owner] = await conn.execute<RowDataPacket[]>('SELECT user_id FROM platform_owner WHERE singleton=1 FOR UPDATE');
  if (owner.length!==1) return 'unauthorized';
  const [authorized] = await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u
    JOIN auth_sessions s ON s.user_id=u.id AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
    JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
    JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission=?
    WHERE u.id=? AND u.account_status='active' FOR UPDATE`,[actor.sessionId,permission,actor.userId]);
  if (authorized.length!==1) return 'unauthorized';
  if (actor.userId===target) return 'not_found';
  // Only permanent deletion can target another admin, and it additionally requires
  // admins:read. Other sensitive reads and status changes retain their old scope.
  const adminException = permission === 'users:delete'
    ? " OR EXISTS (SELECT 1 FROM admin_permission_grants g WHERE g.user_id=? AND g.permission='admins:read')"
    : '';
  const args = permission === 'users:delete' ? [target, actor.userId] : [target];
  const [visible] = await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u WHERE u.id=?
    AND NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id)
    AND (NOT EXISTS (SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')${adminException}) FOR UPDATE`, args);
  return visible.length===1 ? 'ok' : 'not_found';
}
