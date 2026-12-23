import { randomUUID } from 'node:crypto';
import { createUserDeletion } from './user-deletion.js';
import { createUserSessions } from './user-sessions.js';
import { lockStaffAction, type StaffActor } from './staff-authorization.js';
import { readWalletHistory } from '../../wallet/services/demo-wallet.js';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import type { Pool, RowDataPacket } from 'mysql2/promise';

interface UserRow extends RowDataPacket { id: string; displayName: string; status: string; createdAt: string; isOwner: number; isAdmin: number; isTeacher: number; avatarId: number | null; avatarPhotoKey: string | null; cursorCreatedAt: string }
interface ContactRow extends RowDataPacket { type: string; value: string; verifiedAt: Date | null; isPrimary: number }
const USER_PAGE_SIZE = 7;
const STAFF_USER_SCOPE = `NOT EXISTS (SELECT 1 FROM platform_owner target_owner WHERE target_owner.user_id=u.id)
  AND NOT EXISTS (SELECT 1 FROM user_role_assignments target_admin WHERE target_admin.user_id=u.id AND target_admin.role_id='admin')
  AND EXISTS (SELECT 1 FROM users actor JOIN auth_sessions s ON s.user_id=actor.id
    JOIN user_role_assignments r ON r.user_id=actor.id AND r.role_id='admin'
    JOIN admin_permission_grants g ON g.user_id=actor.id AND g.permission='users:read'
    WHERE actor.id=? AND actor.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3))`;

const columns = `u.id, u.display_name AS displayName, u.account_status AS status,
  EXISTS(SELECT 1 FROM platform_owner p WHERE p.user_id=u.id) AS isOwner,
  EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AS isAdmin,
  EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='teacher') AS isTeacher`;
export function createAdministrationUsers(pool: Pool, photos?: Pick<AvatarPhotos, 'remove'>) {
  const deleteAccount = createUserDeletion(pool, photos);
  return {
    deleteAccount,
    sessions: createUserSessions(pool),
    async count(actor: StaffActor, staff: boolean) {
      // The total follows the unfiltered list scope and revalidates session and grant.
      const authorization = staff
        ? `SELECT actor.id FROM users actor JOIN auth_sessions s ON s.user_id=actor.id
           JOIN user_role_assignments r ON r.user_id=actor.id AND r.role_id='admin'
           JOIN admin_permission_grants g ON g.user_id=actor.id AND g.permission='users:read'
           WHERE actor.id=? AND actor.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)`
        : `SELECT actor.id FROM platform_owner p JOIN users actor ON actor.id=p.user_id
           JOIN auth_sessions s ON s.user_id=actor.id WHERE p.singleton=1 AND actor.id=? AND actor.account_status='active'
           AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)`;
      const scope = staff ? `WHERE NOT EXISTS (SELECT 1 FROM platform_owner p WHERE p.user_id=u.id)
        AND NOT EXISTS (SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')` : '';
      const [rows] = await pool.execute<RowDataPacket[]>(`SELECT (SELECT COUNT(*) FROM users u ${scope}) AS total WHERE EXISTS (${authorization})`, [actor.userId, actor.sessionId]);
      return rows.length ? Number(rows[0].total) : null;
    },
    async list(query: string, after: string | null) {
      // Prefix search permits the database to use the indexes; LIKE wildcards are literal input.
      const prefix = query.replace(/[\\%_]/g, '\\$&') + '%';
      const digits = query.replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) - (c >= '۰' && c <= '۹' ? 1776 : 1632)));
      const phone = /^09[0-9]*$/.test(digits) ? '+98' + digits.slice(1) : /^98[0-9]*$/.test(digits) ? '+' + digits : digits;
      const contactPrefix = phone.toLowerCase().replace(/[\\%_]/g, '\\$&') + '%';
      // DATETIME is a wall-clock value; keep the exact database value in the cursor.
      const [cursorTime, cursorId] = after ? after.split('|') : [null, null];
      const [rows] = await pool.query<UserRow[]>(`SELECT ${columns}, LEFT(DATE_FORMAT(u.created_at, '%Y-%m-%d %H:%i:%s.%f'), 23) AS cursorCreatedAt FROM users u
        WHERE (? IS NULL OR u.created_at < ? OR (u.created_at = ? AND u.id < ?)) AND (? = '' OR u.display_name LIKE ? OR EXISTS
          (SELECT 1 FROM user_contacts c WHERE c.user_id=u.id AND c.type IN ('email','phone') AND c.normalized_value LIKE ?))
        ORDER BY u.created_at DESC, u.id DESC LIMIT ${USER_PAGE_SIZE + 1}`, [cursorTime, cursorTime, cursorTime, cursorId, query, prefix, Buffer.from(contactPrefix)]);
      const page = rows.slice(0, USER_PAGE_SIZE);
      return {
        items: page.map(({cursorCreatedAt: _cursorCreatedAt, ...r}) => ({...r, isOwner: !!r.isOwner, isAdmin: !!r.isAdmin, isTeacher: !!r.isTeacher})),
        nextCursor: rows.length > USER_PAGE_SIZE ? `${page[USER_PAGE_SIZE - 1].cursorCreatedAt}|${page[USER_PAGE_SIZE - 1].id}` : null
      };
    },
    // Scoped admin reads deliberately return no contacts, avatar key or financial information.
    // Membership, session and grant are checked again in the data query, not only in middleware.
    async staffList(actor: { userId:string; sessionId:string }, query:string, after:string|null) {
      const prefix=query.replace(/[\\%_]/g, '\\$&') + '%';
      const digits=query.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'&&c<='۹'?1776:1632)));
      const phone=/^09[0-9]*$/.test(digits)?'+98'+digits.slice(1):/^98[0-9]*$/.test(digits)?'+'+digits:digits;
      const contactPrefix=phone.toLowerCase().replace(/[\\%_]/g,'\\$&')+'%';
      const [cursorTime,cursorId]=after ? after.split('|') : [null,null];
      const [rows]=await pool.query<UserRow[]>(`SELECT u.id, u.display_name AS displayName, u.account_status AS status,
        EXISTS(SELECT 1 FROM user_role_assignments teacher WHERE teacher.user_id=u.id AND teacher.role_id='teacher') AS isTeacher,
        LEFT(DATE_FORMAT(u.created_at, '%Y-%m-%d %H:%i:%s.%f'),23) AS cursorCreatedAt
        FROM users u WHERE
        ${STAFF_USER_SCOPE}
        AND (? IS NULL OR u.created_at < ? OR (u.created_at = ? AND u.id < ?))
        AND (? = '' OR u.display_name LIKE ? OR (EXISTS (SELECT 1 FROM admin_permission_grants contact_grant WHERE contact_grant.user_id=? AND contact_grant.permission='users:contacts:read') AND EXISTS (SELECT 1 FROM user_contacts c WHERE c.user_id=u.id AND c.type IN ('email','phone') AND c.normalized_value LIKE ?)))
        ORDER BY u.created_at DESC, u.id DESC LIMIT ${USER_PAGE_SIZE + 1}`,
        [actor.userId,actor.sessionId,cursorTime,cursorTime,cursorTime,cursorId,query,prefix,actor.userId,Buffer.from(contactPrefix)]);
      const page=rows.slice(0,USER_PAGE_SIZE);
      return {items:page.map(row=>({id:row.id,displayName:row.displayName,status:row.status,isTeacher:!!row.isTeacher})),
        nextCursor:rows.length>USER_PAGE_SIZE?`${page[USER_PAGE_SIZE-1].cursorCreatedAt}|${page[USER_PAGE_SIZE-1].id}`:null};
    },
    async staffDetail(actor:{userId:string;sessionId:string}, id:string) {
      const [rows]=await pool.execute<UserRow[]>(`SELECT u.id, u.display_name AS displayName, u.account_status AS status,
        EXISTS(SELECT 1 FROM user_role_assignments teacher WHERE teacher.user_id=u.id AND teacher.role_id='teacher') AS isTeacher,
        DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS createdAt, u.avatar_id AS avatarId, u.avatar_photo_key AS avatarPhotoKey
        FROM users u WHERE u.id=?
        AND ${STAFF_USER_SCOPE}`,
        [id,actor.userId,actor.sessionId]);
      const row=rows[0];return row?{id:row.id,displayName:row.displayName,status:row.status,createdAt:row.createdAt,isTeacher:!!row.isTeacher,avatarId:row.avatarId ?? null,hasPhoto:!!row.avatarPhotoKey}:null;
    },
    async staffPhotoKey(actor:StaffActor,id:string) {
      const [rows]=await pool.execute<UserRow[]>(`SELECT u.avatar_photo_key AS avatarPhotoKey FROM users u WHERE u.id=?
        AND ${STAFF_USER_SCOPE}`,[id,actor.userId,actor.sessionId]);
      return rows[0]?.avatarPhotoKey ?? null;
    },
    async staffSensitiveRead(actor:StaffActor, id:string, kind:'contacts'|'wallet', before:string|null = null) {
      const conn=await pool.getConnection();
      try {
        await conn.beginTransaction();
        try {
          const visible=await lockStaffAction(conn,actor,id,'users:read');
          if(visible!=='ok') { await conn.rollback();return {status:visible} as const; }
          const authorized=await lockStaffAction(conn,actor,id,kind==='contacts'?'users:contacts:read':'wallets:read');
          if(authorized!=='ok') { await conn.rollback();return {status:authorized} as const; }
          if(kind==='contacts') {
            const [rows]=await conn.execute<ContactRow[]>('SELECT type, value, verified_at AS verifiedAt, is_primary AS isPrimary FROM user_contacts WHERE user_id=? ORDER BY type, is_primary DESC, id',[id]);
            await conn.commit();return {status:'ok',kind:'contacts',data:rows.map(c=>({type:c.type,value:c.value,verified:!!c.verifiedAt,primary:!!c.isPrimary}))} as const;
          }
          const data=await readWalletHistory(conn,id,before,5);
          await conn.commit();return {status:'ok',kind:'wallet',data} as const;
        } catch(error) { try {await conn.rollback()} catch {} throw error; }
      } finally {conn.release()}
    },
    async setStatus(actor: { userId: string; sessionId: string }, id: string, expected: 'active' | 'suspended', name: string, staff = false) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        try {
          if (staff) {
            const allowed=await lockStaffAction(conn,actor,id,'users:suspend');
            if (allowed!=='ok') { await conn.rollback(); return allowed; }
          } else {
            const [owner] = await conn.execute<RowDataPacket[]>("SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) FOR UPDATE", [actor.userId, actor.sessionId]);
            if (owner.length !== 1) { await conn.rollback(); return 'unauthorized' as const; }
          }
          if (actor.userId === id) { await conn.rollback(); return 'conflict' as const; }
          const [rows] = await conn.execute<RowDataPacket[]>('SELECT display_name, account_status FROM users WHERE id=? FOR UPDATE', [id]);
          if (!rows.length) { await conn.rollback(); return 'not_found' as const; }
          if (rows[0].display_name !== name || rows[0].account_status !== expected) { await conn.rollback(); return 'conflict' as const; }
          const next = expected === 'active' ? 'suspended' : 'active';
          await conn.execute('UPDATE users SET account_status=? WHERE id=?', [next, id]);
          if (next === 'suspended') {
            await conn.execute('UPDATE refresh_tokens r JOIN auth_sessions s ON s.id=r.session_id SET r.revoked_at=COALESCE(r.revoked_at, UTC_TIMESTAMP(3)) WHERE s.user_id=?', [id]);
            await conn.execute("UPDATE auth_sessions SET status='revoked', revoked_at=COALESCE(revoked_at, UTC_TIMESTAMP(3)) WHERE user_id=?", [id]);
          }
          await conn.execute('INSERT INTO access_audit (id, actor_id, target_id, action, changes, reason) VALUES (?, ?, ?, ?, ?, ?)', [randomUUID(), actor.userId, id, next === 'active' ? 'account_activated' : 'account_suspended', JSON.stringify({from: expected, to: next}), null]);
          await conn.commit(); return 'ok' as const;
        } catch (error) { try { await conn.rollback(); } catch {} throw error; }
      } finally { conn.release(); }
    },
    async photoKey(id: string) {
      const [rows] = await pool.execute<UserRow[]>('SELECT avatar_photo_key AS avatarPhotoKey FROM users WHERE id=?', [id]);
      return rows[0]?.avatarPhotoKey ?? null;
    },
    async exists(id: string) {
      const [rows] = await pool.execute<UserRow[]>('SELECT id FROM users WHERE id=?', [id]);
      return rows.length === 1;
    },
    async detail(id: string) {
      const [users] = await pool.execute<UserRow[]>(`SELECT ${columns}, DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS createdAt, u.avatar_id AS avatarId, u.avatar_photo_key AS avatarPhotoKey FROM users u WHERE u.id=?`, [id]);
      if (!users[0]) return null;
      const [contacts] = await pool.execute<ContactRow[]>('SELECT type, value, verified_at AS verifiedAt, is_primary AS isPrimary FROM user_contacts WHERE user_id=? ORDER BY type, is_primary DESC, id', [id]);
      const r = users[0];
      const { avatarPhotoKey, ...safe } = r;
      return { ...safe, hasPhoto: !!avatarPhotoKey, isOwner: !!r.isOwner, isAdmin: !!r.isAdmin, isTeacher: !!r.isTeacher, contacts: contacts.map(c => ({type:c.type, value:c.value, verified:!!c.verifiedAt, primary:!!c.isPrimary})) };
    }
  };
}
export type AdministrationUsers = ReturnType<typeof createAdministrationUsers>;
