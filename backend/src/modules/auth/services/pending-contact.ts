import { TEMPORARY_PHONE_DELIVERY_CODE, TEMPORARY_PHONE_ACCEPTED_CODE } from '../support/temporary-phone.js';
import { randomUUID } from 'node:crypto';
import { requiredEmailSchema } from '../validators/email-address-validators.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { EmailProvider } from '../../email/email-provider.js';
import type { SmsProvider } from '../../sms/sms-provider.js';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';
import { digestChallengeCode, generateChallengeCode, matchesChallengeCode } from '../support/challenge-code.js';

type ContactType = 'email' | 'phone';
interface Session extends RowDataPacket { user_id: string; }
interface Claimed extends RowDataPacket { user_id: string; }
interface Existing extends RowDataPacket { id: string; normalized_value: Buffer; verified_at: Date | null; }
interface Pending extends RowDataPacket { id: string; value: string; normalized_value: Buffer; code_digest: Buffer; expires_at: Date; attempts_count: number; }
export interface PendingContactService {
  start(user: string, session: string, type: ContactType, input: string, ip: string): Promise<'accepted' | 'reauth' | 'limited' | 'delivery_failed'>;
  verify(user: string, type: ContactType, code: string, ip: string, session: string): Promise<boolean | 'email_taken' | 'email_unavailable'>;
}
function normalized(type: ContactType, input: string): string | null {
  if (type === 'email') { const value = input.trim().toLowerCase(); return requiredEmailSchema.validate(value).error ? null : value; }
  const phone = parsePhoneNumberFromString(input.trim(), 'IR');
  return phone?.country === 'IR' && phone.isValid() && phone.getType() === 'MOBILE' ? phone.number : null;
}
/** A proposed contact is never usable for login or recovery before verification. */
export function createPendingContactService(pool: Pool, email: EmailProvider, sms: SmsProvider, otpKey: Buffer, rateKey: Buffer): PendingContactService {
  if (otpKey.length < 32 || rateKey.length < 32 || otpKey.equals(rateKey)) throw new Error('Invalid contact configuration.');
  return {
    async start(user, session, type, input, ip) {
      const value = normalized(type, input); if (!value) throw new Error('Invalid contact.');
      const now = new Date();
      if (type === 'email') {
        const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-ip', identifier: ip, max: 20, windowMs: 900000, now });
        const userOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-user', identifier: user, max: 5, windowMs: 900000, now });
        const addressOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-contact', identifier: value, max: 5, windowMs: 3600000, now });
        if (!ipOk || !userOk || !addressOk) return 'limited';
      }
      const id = randomUUID(), code = type === 'email' ? generateChallengeCode() : TEMPORARY_PHONE_DELIVERY_CODE;
      const digest = digestChallengeCode(otpKey, { challengeId: id, contactId: type === 'email' ? `${id}:${session}` : id, purpose: type === 'email' ? 'email_verification' : 'phone_verification' }, code);
      const connection = await pool.getConnection(); let deliver = false;
      try {
        await connection.beginTransaction();
        try {
          const [sessions] = await connection.execute<Session[]>("SELECT s.user_id FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.status = 'active' AND s.expires_at > ? AND s.created_at >= ? AND u.account_status = 'active' FOR UPDATE", [session, now, new Date(now.getTime() - 600000)]);
          if (!sessions[0] || sessions[0].user_id !== user) { await connection.rollback(); return 'reauth'; }
          // Email requests always issue the same proof challenge, regardless of ownership.
          // Never attach the address or disclose a conflict before proving mailbox access.
          let eligible = type === 'email';
          if (type === 'phone') {
            const [contacts] = await connection.execute<Existing[]>('SELECT id, normalized_value, verified_at FROM user_contacts WHERE user_id = ? AND type = ? FOR UPDATE', [user, type]);
            const [claimed] = await connection.execute<Claimed[]>('SELECT user_id FROM user_contacts WHERE type = ? AND normalized_value = ? LIMIT 1 FOR UPDATE', [type, Buffer.from(value)]);
            eligible = (!claimed[0] || claimed[0].user_id === user) && (!contacts.length || (contacts.length === 1 && !contacts[0].verified_at && contacts[0].normalized_value.equals(Buffer.from(value))));
          }
          if (eligible) {
            await connection.execute('INSERT INTO pending_contacts (id, user_id, type, value, normalized_value, code_digest, expires_at, attempts_count) VALUES (?, ?, ?, ?, ?, ?, ?, 0) ON DUPLICATE KEY UPDATE id = VALUES(id), value = VALUES(value), normalized_value = VALUES(normalized_value), code_digest = VALUES(code_digest), expires_at = VALUES(expires_at), attempts_count = 0, created_at = ?', [id, user, type, value, Buffer.from(value), Buffer.from(digest), new Date(now.getTime() + (type === 'email' ? 600000 : 1800000)), now]);
            deliver = true;
          }
          await connection.commit();
        } catch (error) { try { await connection.rollback(); } catch {} throw error; }
      } finally { connection.release(); }
      if (deliver) {
        try { if (type === 'email') await email.sendVerificationCode(value, code); else await sms.sendVerificationCode(value, code); }
        catch {
          if (type === 'email') {
            // Only invalidate this request; never erase a newer concurrent challenge.
            await pool.execute('DELETE FROM pending_contacts WHERE id = ? AND user_id = ?', [id, user]);
            return 'delivery_failed';
          }
        }
      }
      return 'accepted';
    },
    async verify(user, type, code, ip, session) {
      const now = new Date();
      if (type === 'email') {
        const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-verify-ip', identifier: ip, max: 50, windowMs: 900000, now });
        const userOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-verify-user', identifier: user, max: 10, windowMs: 900000, now });
        if (!ipOk || !userOk) return false;
      }
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          if (type === 'email') {
            // Recheck and lock the current session at the point of the write.
            const [sessions] = await connection.execute<Session[]>("SELECT s.user_id FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.status = 'active' AND s.expires_at > ? AND u.account_status = 'active' FOR UPDATE", [session, now]);
            if (!sessions[0] || sessions[0].user_id !== user) { await connection.rollback(); return false; }
          }
          const [rows] = await connection.execute<Pending[]>("SELECT p.id, p.value, p.normalized_value, p.code_digest, p.expires_at, p.attempts_count FROM pending_contacts p JOIN users u ON u.id = p.user_id WHERE p.user_id = ? AND p.type = ? AND u.account_status = 'active' FOR UPDATE", [user, type]);
          const pending = rows[0];
          if (!pending || pending.expires_at.getTime() <= now.getTime()) { await connection.rollback(); return false; }
          const valid = type === 'phone' ? code === TEMPORARY_PHONE_ACCEPTED_CODE : pending.attempts_count < 5 && matchesChallengeCode(otpKey, { challengeId: pending.id, contactId: `${pending.id}:${session}`, purpose: 'email_verification' }, code, pending.code_digest.toString('utf8'));
          if (!valid) {
            if (type === 'email') await connection.execute('UPDATE pending_contacts SET attempts_count = attempts_count + 1 WHERE id = ?', [pending.id]);
            await connection.commit(); return false;
          }
          const [existing] = await connection.execute<Existing[]>('SELECT id, normalized_value, verified_at FROM user_contacts WHERE user_id = ? AND type = ? FOR UPDATE', [user, type]);
          if (type === 'email') {
            const [claimed] = await connection.execute<Claimed[]>('SELECT user_id FROM user_contacts WHERE type = ? AND normalized_value = ? LIMIT 1 FOR UPDATE', [type, pending.normalized_value]);
            if (claimed[0] && claimed[0].user_id !== user) {
              await connection.execute('DELETE FROM pending_contacts WHERE id = ? AND user_id = ?', [pending.id, user]);
              await connection.commit(); return 'email_taken';
            }
          }
          if (existing.length) {
            if (existing.length !== 1 || existing[0].verified_at || !existing[0].normalized_value.equals(pending.normalized_value)) {
              if (type !== 'email') { await connection.rollback(); return false; }
              await connection.execute('DELETE FROM pending_contacts WHERE id = ? AND user_id = ?', [pending.id, user]);
              await connection.commit(); return 'email_unavailable';
            }
            await connection.execute('UPDATE user_contacts SET verified_at = ?, updated_at = ? WHERE id = ? AND user_id = ?', [now, now, existing[0].id, user]);
          } else {
            try {
              await connection.execute('INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at, is_primary) VALUES (?, ?, ?, ?, ?, ?, 1)', [randomUUID(), user, type, pending.value, pending.normalized_value, now]);
            } catch (error) {
              // A competing account may claim the email after the check. Consume this
              // already-proved challenge without transferring or merging accounts.
              if (type !== 'email' || !(error instanceof Error) || !('code' in error) || error.code !== 'ER_DUP_ENTRY') throw error;
              await connection.execute('DELETE FROM pending_contacts WHERE id = ? AND user_id = ?', [pending.id, user]);
              await connection.commit(); return 'email_taken';
            }
          }
          await connection.execute('DELETE FROM pending_contacts WHERE id = ? AND user_id = ?', [pending.id, user]);
          await connection.commit(); return true;
        } catch (error) {
          try { await connection.rollback(); } catch {}
          if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return false;
          throw error;
        }
      } finally { connection.release(); }
    }
  };
}
