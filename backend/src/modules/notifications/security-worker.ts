import { randomUUID } from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { SecurityNoticeProvider } from '../sms/faraz-security-notice.js';
interface EventRow extends RowDataPacket { id: string; user_id: string; attempts: number; }
interface PhoneRow extends RowDataPacket { value: string; }
export type WorkerResult = 'empty' | 'accepted' | 'retry' | 'failed' | 'needs_review' | 'lost_lease';

/** Process at most one item per invocation. Delivery is at-least-once, not exactly-once. */
export async function processSecurityNotification(pool: Pool, sms: SecurityNoticeProvider, now: Date = new Date()): Promise<WorkerResult> {
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid worker time.');
  const connection = await pool.getConnection();
  let event: EventRow | undefined, phone: string | undefined;
  const lease = randomUUID();
  try {
    await connection.beginTransaction();
    try {
      const [rows] = await connection.execute<EventRow[]>("SELECT id, user_id, attempts FROM security_notifications WHERE event = 'password_changed' AND ((status = 'pending' AND available_at <= ?) OR (status = 'processing' AND lease_until <= ?)) ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED", [now, now]);
      event = rows[0];
      if (!event) { await connection.commit(); return 'empty'; }
      // Crashes after claim consume an attempt too; do not retry indefinitely.
      if (event.attempts >= 5) {
        await connection.execute("UPDATE security_notifications SET status = 'failed', lease_token = NULL, lease_until = NULL, updated_at = ? WHERE id = ?", [now, event.id]);
        await connection.commit(); return 'failed';
      }
      const [phones] = await connection.execute<PhoneRow[]>("SELECT c.value FROM user_contacts c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.type = 'phone' AND c.verified_at IS NOT NULL AND u.account_status = 'active' ORDER BY c.is_primary DESC, c.created_at, c.id LIMIT 1", [event.user_id]);
      phone = phones[0]?.value;
      if (!phone) {
        // Product decision for no phone is still open; never invent an email fallback.
        await connection.execute("UPDATE security_notifications SET status = 'needs_review', lease_token = NULL, lease_until = NULL, updated_at = ? WHERE id = ?", [now, event.id]);
        await connection.commit(); return 'needs_review';
      }
      await connection.execute("UPDATE security_notifications SET status = 'processing', attempts = attempts + 1, lease_token = ?, lease_until = ?, updated_at = ? WHERE id = ?", [lease, new Date(now.getTime() + 120000), now, event.id]);
      await connection.commit();
    } catch (error) { try { await connection.rollback(); } catch { /* Preserve error. */ } throw error; }
  } finally { connection.release(); }
  let accepted = false;
  try { await sms.sendPasswordChangedNotice(phone); accepted = true; } catch { /* Do not persist or log provider details. */ }
  const status = accepted ? 'accepted' : event.attempts + 1 >= 5 ? 'failed' : 'pending';
  const completedAt = new Date();
  const [result] = await pool.execute<import('mysql2/promise').ResultSetHeader>('UPDATE security_notifications SET status = ?, available_at = ?, lease_token = NULL, lease_until = NULL, updated_at = ? WHERE id = ? AND status = \'processing\' AND lease_token = ?', [status, new Date(completedAt.getTime() + 15 * 60000), completedAt, event.id, lease]);
  if (result.affectedRows !== 1) return 'lost_lease';
  return status === 'pending' ? 'retry' : status;
}
