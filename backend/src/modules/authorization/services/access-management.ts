import { randomUUID } from 'node:crypto';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import {createTargetedNotification,encodePrivateNotification} from '../../notifications/services/targeted-notification.js';
import { DEFAULT_ADMIN_PERMISSIONS, normalizeAdminPermissions, type AdminPermission } from '../policies/catalog.js';

export type AccessErrorCode = 'BAD_REQUEST' | 'UNAUTHORIZED' | 'NOT_FOUND' | 'CONFLICT' | 'CONFIRM_REQUIRED';
export class AccessError extends Error {
  constructor(public readonly code: AccessErrorCode) { super(code); }
}
export interface Actor { userId: string; sessionId: string; }
export interface AdminSnapshot { userId: string; displayName: string; version: string; permissions: AdminPermission[]; }
export interface AdminListItem { userId:string; displayName:string; permissionCount:number; }
export interface AdminDetail extends AdminSnapshot { appointedAt:string; }
export interface AccessManagement {
  effective(actor: Actor): Promise<AdminPermission[]>;
  count(actor: Actor, kind: 'admins' | 'audit', staff: boolean): Promise<number>;
  list(actor: Actor, limit: number, after: string | null): Promise<{ items: AdminListItem[]; nextCursor: string | null }>;
  detail(actor: Actor, target: string): Promise<AdminDetail>;
  staffList(actor: Actor, limit: number, after: string | null): Promise<{items: {userId:string; displayName:string}[]; nextCursor:string | null}>;
  staffDetail(actor: Actor, target: string): Promise<{userId:string; displayName:string; appointedAt:string}>;
  candidates(actor: Actor, after: string | null, limit: number): Promise<{ userId: string; displayName: string }[]>;
  audit(actor: Actor, limit: number, cursor: string | null, staff?: boolean): Promise<{ items: unknown[]; nextCursor: string | null }>;
  auditDetail(actor: Actor, id: string, staff?: boolean): Promise<unknown>;
  appoint(actor: Actor, target: string, reason: string | null): Promise<AdminSnapshot>;
  update(actor: Actor, target: string, version: string, permissions: AdminPermission[], confirmRemoval: boolean, reason: string | null): Promise<AdminSnapshot | null>;
}
interface Row extends RowDataPacket { id: string; display_name: string; account_status: string; version: string; appointed_at: string; permission_count: number; cursor_created:string; }
interface Grant extends RowDataPacket { permission: string; }
// Retired grants are ignored when reading existing data; they never grant new access.
const retiredPermissions=new Set(['articles:read','podcasts:read','podcasts:all:read','comments:podcasts:review']);
function currentPermissions(rows:Grant[]):AdminPermission[]|null {
  return normalizeAdminPermissions(rows.map(row=>row.permission).filter(permission=>!retiredPermissions.has(permission)));
}
interface IdRow extends RowDataPacket { id: string; }
interface OwnerRow extends IdRow { senderName:string; }

async function transaction<T>(pool: Pool, fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try { await conn.beginTransaction(); const value = await fn(conn); await conn.commit(); return value; }
  catch (error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
}
/** Serialize privileged mutations and revalidate ownership/session inside their transaction. */
async function lockOwner(conn: PoolConnection, actor: Actor): Promise<string> {
  const [rows] = await conn.execute<OwnerRow[]>("SELECT p.user_id AS id, u.display_name AS senderName FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) FOR UPDATE", [actor.userId, actor.sessionId]);
  if (rows.length !== 1) throw new AccessError('UNAUTHORIZED');
  return rows[0].senderName;
}
/** Revalidate the actor and grant inside the transaction, serialized against owner changes. */
async function lockStaffRead(conn: PoolConnection, actor: Actor, permission: 'admins:read' | 'access-audit:read'): Promise<void> {
  const [owner] = await conn.execute<IdRow[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
  if (owner.length !== 1) throw new AccessError('UNAUTHORIZED');
  const [rows] = await conn.execute<IdRow[]>(`SELECT u.id FROM users u
    JOIN auth_sessions s ON s.user_id=u.id AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
    JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
    JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission=?
    WHERE u.id=? AND u.account_status='active' FOR UPDATE`, [actor.sessionId, permission, actor.userId]);
  if (rows.length !== 1) throw new AccessError('UNAUTHORIZED');
}
async function lockTarget(conn: PoolConnection, target: string, requireActive = false): Promise<Row> {
  const [rows] = await conn.execute<Row[]>('SELECT id, display_name, account_status FROM users WHERE id=? FOR UPDATE', [target]);
  if (!rows[0] || (requireActive && rows[0].account_status !== 'active')) throw new AccessError('NOT_FOUND');
  return rows[0];
}
async function audit(conn: PoolConnection, actor: Actor, target: string, action: string, changes: object, reason: string | null) {
  await conn.execute('INSERT INTO access_audit (id, actor_id, target_id, action, changes, reason) VALUES (?, ?, ?, ?, ?, ?)', [randomUUID(), actor.userId, target, action, JSON.stringify(changes), reason]);
}
async function readGrants(conn: PoolConnection, target: string): Promise<AdminPermission[]> {
  const [rows] = await conn.execute<Grant[]>('SELECT permission FROM admin_permission_grants WHERE user_id=? ORDER BY permission', [target]);
  const normalized = currentPermissions(rows);
  if (!normalized) throw new Error('Unknown persisted admin permission; access change blocked.');
  return normalized;
}
async function listAdmins(conn:PoolConnection,limit:number,after:string|null,staffId?:string) {
  const cursor=after?parseDatetimeKeysetCursor(after):null;
  if(after&&!cursor)throw new AccessError('BAD_REQUEST');
  const where=staffId?'u.id<>? AND NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id)':'1=1';
  const args:(string|number)[]=staffId?[staffId]:[];
  if(cursor)args.push(cursor.createdAt,cursor.createdAt,cursor.id);
  args.push(limit+1);
  const [rows]=await conn.query<Row[]>(`SELECT u.id, u.display_name, DATE_FORMAT(a.created_at, '%Y-%m-%d %H:%i:%s.%f') AS cursor_created${staffId?'':", (SELECT COUNT(*) FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission NOT IN ('podcasts:read','podcasts:all:read','comments:podcasts:review')) AS permission_count"} FROM admin_access a JOIN users u ON u.id=a.user_id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin' WHERE ${where} ${cursor?'AND (a.created_at < ? OR (a.created_at = ? AND u.id < ?))':''} ORDER BY a.created_at DESC, u.id DESC LIMIT ?`,args);
  const page=rows.slice(0,limit),last=page.at(-1);
  return {rows:page,nextCursor:rows.length>limit&&last?`${last.cursor_created}~${last.id}`:null};
}
export function createAccessManagement(pool: Pool): AccessManagement {
  return {
    async effective(actor) {
      const [rows] = await pool.execute<Grant[]>("SELECT g.permission FROM admin_permission_grants g JOIN user_role_assignments r ON r.user_id=g.user_id AND r.role_id='admin' JOIN users u ON u.id=g.user_id AND u.account_status='active' JOIN auth_sessions s ON s.user_id=u.id AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) WHERE g.user_id=? ORDER BY g.permission", [actor.sessionId, actor.userId]);
      const permissions = currentPermissions(rows);
      if (!permissions) throw new Error('Unknown persisted admin permission.');
      return permissions;
    },
    async count(actor, kind, staff) {
      return transaction(pool, async conn => {
        if (staff) await lockStaffRead(conn, actor, kind === 'admins' ? 'admins:read' : 'access-audit:read');
        else await lockOwner(conn, actor);
        const query = kind === 'audit' ? 'SELECT COUNT(*) AS total FROM access_audit' : `SELECT COUNT(*) AS total FROM admin_access a
          JOIN users u ON u.id=a.user_id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
          ${staff ? 'WHERE u.id<>? AND NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id)' : ''}`;
        const [rows] = await conn.execute<RowDataPacket[]>(query, kind === 'admins' && staff ? [actor.userId] : []);
        return Number(rows[0].total);
      });
    },
    async list(actor, limit, after) {
      return transaction(pool, async conn => {
        await lockOwner(conn, actor);
        const page=await listAdmins(conn,limit,after);
        return {items:page.rows.map(row=>({userId:row.id,displayName:row.display_name,permissionCount:Number(row.permission_count)})),nextCursor:page.nextCursor};
      });
    },
    async staffList(actor, limit, after) {
      return transaction(pool, async conn => {
        await lockStaffRead(conn, actor, 'admins:read');
        const page=await listAdmins(conn,limit,after,actor.userId);
        return {items:page.rows.map(row=>({userId:row.id,displayName:row.display_name})),nextCursor:page.nextCursor};
      });
    },
    async staffDetail(actor, target) {
      return transaction(pool, async conn => {
        await lockStaffRead(conn, actor, 'admins:read');
        const [rows] = await conn.execute<Row[]>(`SELECT u.id, u.display_name, DATE_FORMAT(a.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS appointed_at
          FROM admin_access a JOIN users u ON u.id=a.user_id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
          WHERE u.id=? AND u.id<>? AND NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id)`, [target, actor.userId]);
        if (!rows[0]) throw new AccessError('NOT_FOUND');
        return {userId:rows[0].id, displayName:rows[0].display_name, appointedAt:rows[0].appointed_at};
      });
    },
    async detail(actor, target) {
      return transaction(pool, async conn => {
        await lockOwner(conn, actor);
        const [rows] = await conn.execute<Row[]>("SELECT u.id, u.display_name, a.version, DATE_FORMAT(a.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS appointed_at FROM admin_access a JOIN users u ON u.id=a.user_id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin' WHERE u.id=?", [target]);
        const row=rows[0];
        if (!row) throw new AccessError('NOT_FOUND');
        const permissions=await readGrants(conn, target);
        return {userId:row.id, displayName:row.display_name, version:row.version, appointedAt:row.appointed_at, permissions};
      });
    },
    async candidates(actor, after, limit) {
      return transaction(pool, async conn => {
        await lockOwner(conn, actor);
        const [rows] = await conn.query<Row[]>("SELECT u.id, u.display_name FROM users u WHERE u.account_status='active' AND (? IS NULL OR u.id > ?) AND NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id) AND NOT EXISTS (SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') ORDER BY u.id LIMIT ?", [after, after, limit]);
        return rows.map(row => ({ userId: row.id, displayName: row.display_name }));
      });
    },
    async audit(actor, limit, cursor, staff = false) {
      let before: { time: string; id: string } | null = null;
      if (cursor) {
        try {
          const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
          if (!parsed || typeof parsed !== 'object') throw new Error();
          const value = parsed as { time?: unknown; id?: unknown };
          if (typeof value.time !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.time) || !Number.isFinite(Date.parse(value.time)) || typeof value.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.id)) throw new Error();
          before = { time: value.time, id: value.id };
        } catch { throw new AccessError('BAD_REQUEST'); }
      }
      return transaction(pool, async conn => {
        if (staff) await lockStaffRead(conn, actor, 'access-audit:read');
        else await lockOwner(conn, actor);
        const clause = before ? 'WHERE (a.created_at < ? OR (a.created_at = ? AND a.id < ?))' : '';
        const args = before ? [new Date(before.time), new Date(before.time), before.id, limit + 1] : [limit + 1];
        const [rows] = await conn.query<RowDataPacket[]>(`SELECT a.id, a.action, DATE_FORMAT(a.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS createdAt, a.created_at AS cursorCreatedAt FROM access_audit a ${clause} ORDER BY a.created_at DESC, a.id DESC LIMIT ?`, args);
        const page = rows.slice(0, limit), last = page[page.length - 1];
        const nextCursor = rows.length > limit ? Buffer.from(JSON.stringify({ time: (last.cursorCreatedAt as Date).toISOString(), id: last.id })).toString('base64url') : null;
        return { items: page.map(({cursorCreatedAt: _cursorCreatedAt, ...row}) => row), nextCursor };
      });
    },
    async auditDetail(actor, id, staff = false) {
      return transaction(pool, async conn => {
        if (staff) await lockStaffRead(conn, actor, 'access-audit:read');
        else await lockOwner(conn, actor);
        const [rows] = await conn.execute<RowDataPacket[]>(`SELECT a.id, a.actor_id AS actorId, a.target_id AS targetId, actor.display_name AS actorName, target.display_name AS targetName, a.action, a.changes, a.reason, DATE_FORMAT(a.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS createdAt FROM access_audit a JOIN users actor ON actor.id=a.actor_id JOIN users target ON target.id=a.target_id WHERE a.id=?`, [id]);
        if (!rows[0]) throw new AccessError('NOT_FOUND');
        return { ...rows[0], changes: JSON.parse(String(rows[0].changes)) };
      });
    },
    async appoint(actor, target, reason) {
      return transaction(pool, async conn => {
        await lockOwner(conn, actor);
        if (actor.userId === target) throw new AccessError('CONFLICT');
        const user = await lockTarget(conn, target, true);
        const [existing] = await conn.execute<IdRow[]>("SELECT user_id AS id FROM user_role_assignments WHERE user_id=? AND role_id='admin'", [target]);
        const [managed] = await conn.execute<IdRow[]>('SELECT user_id AS id FROM admin_access WHERE user_id=?', [target]);
        if (existing.length || managed.length) throw new AccessError('CONFLICT');
        await conn.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'admin')", [target]);
        const version = randomUUID();
        await conn.execute('INSERT INTO admin_access (user_id, version) VALUES (?, ?)', [target, version]);
        for (const permission of DEFAULT_ADMIN_PERMISSIONS) await conn.execute('INSERT INTO admin_permission_grants (user_id, permission) VALUES (?, ?)', [target, permission]);
        await audit(conn, actor, target, 'admin_appointed', { permissions: DEFAULT_ADMIN_PERMISSIONS }, reason);
        return { userId: target, displayName: user.display_name, version, permissions: [...DEFAULT_ADMIN_PERMISSIONS] };
      });
    },
    async update(actor, target, version, permissions, confirmRemoval, reason) {
      const validated = normalizeAdminPermissions(permissions);
      if (!validated) throw new AccessError('BAD_REQUEST');
      permissions = validated;
      return transaction(pool, async conn => {
        const senderName=await lockOwner(conn, actor);
        if (actor.userId === target) throw new AccessError('CONFLICT');
        const user = await lockTarget(conn, target);
        const [rows] = await conn.execute<Row[]>("SELECT a.version FROM admin_access a JOIN user_role_assignments r ON r.user_id=a.user_id AND r.role_id='admin' WHERE a.user_id=? FOR UPDATE", [target]);
        if (!rows.length) throw new AccessError('NOT_FOUND');
        if (rows[0].version !== version) throw new AccessError('CONFLICT');
        const old = await readGrants(conn, target);
        if (!permissions.length && !confirmRemoval) throw new AccessError('CONFIRM_REQUIRED');
        if (permissions.length === old.length && permissions.every(p => old.includes(p))) return { userId: target, displayName: user.display_name, version, permissions };
        const nextVersion = randomUUID();
        // Keep legacy grants untouched while updating an existing administrator; they are
        // ignored by current authorization and removed only when the role is revoked.
        if(permissions.length)await conn.execute(`DELETE FROM admin_permission_grants WHERE user_id=? AND permission NOT IN (${[...retiredPermissions].map(()=>'?').join(',')})`,[target,...retiredPermissions]);
        else await conn.execute('DELETE FROM admin_permission_grants WHERE user_id=?', [target]);
        if (!permissions.length) {
          await conn.execute('DELETE FROM admin_access WHERE user_id=?', [target]);
          await conn.execute("DELETE FROM user_role_assignments WHERE user_id=? AND role_id='admin'", [target]);
        } else {
          for (const permission of permissions) await conn.execute('INSERT INTO admin_permission_grants (user_id, permission) VALUES (?, ?)', [target, permission]);
          await conn.execute('UPDATE admin_access SET version=? WHERE user_id=?', [nextVersion, target]);
        }
        const added=permissions.filter(permission=>!old.includes(permission));
        if(added.length){
          const body=`مجوزهای زیر به حساب شما اضافه شد:\n${added.map(permission=>`• ${permission}`).join('\n')}`;
          await createTargetedNotification(conn,actor.userId,senderName,encodePrivateNotification('مجوز جدید',body),[target]);
        }
        await audit(conn, actor, target, permissions.length ? 'admin_permissions_changed' : 'admin_removed', { before: old, after: permissions }, reason);
        return permissions.length ? { userId: target, displayName: user.display_name, version: nextVersion, permissions } : null;
      });
    }
  };
}
