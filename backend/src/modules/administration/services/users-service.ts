import type { Pool, RowDataPacket } from 'mysql2/promise';

interface UserRow extends RowDataPacket { id: string; displayName: string; status: string; createdAt: string; isOwner: number; isAdmin: number; isTeacher: number; avatarId: number | null; avatarPhotoKey: string | null; cursorCreatedAt: string }
interface ContactRow extends RowDataPacket { type: string; value: string; verifiedAt: Date | null; isPrimary: number }
const columns = `u.id, u.display_name AS displayName, u.account_status AS status,
  EXISTS(SELECT 1 FROM platform_owner p WHERE p.user_id=u.id) AS isOwner,
  EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AS isAdmin,
  EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='teacher') AS isTeacher`;
export function createAdministrationUsers(pool: Pool) {
  return {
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
        ORDER BY u.created_at DESC, u.id DESC LIMIT 11`, [cursorTime, cursorTime, cursorTime, cursorId, query, prefix, Buffer.from(contactPrefix)]);
      const page = rows.slice(0, 10);
      return {
        items: page.map(({cursorCreatedAt: _cursorCreatedAt, ...r}) => ({...r, isOwner: !!r.isOwner, isAdmin: !!r.isAdmin, isTeacher: !!r.isTeacher})),
        nextCursor: rows.length > 10 ? `${page[9].cursorCreatedAt}|${page[9].id}` : null
      };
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
