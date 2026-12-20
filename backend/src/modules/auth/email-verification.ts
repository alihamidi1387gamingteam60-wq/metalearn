import { createHash, randomUUID } from 'node:crypto';
import Joi from 'joi';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { EmailProvider } from '../email/email-provider.js';
import { consumeRateLimit } from '../security/mysql-rate-limit.js';
import { digestChallengeCode, generateChallengeCode } from './challenge-code.js';
import { verifyContact } from './verify-contact.js';

interface Contact extends RowDataPacket { id: string; value: string; }
interface SessionRow extends RowDataPacket { user_id: string; }
interface Challenge extends RowDataPacket { id: string; contact_id: string; }
export interface EmailVerification {
  add(userId: string, token: string, address: string, ip: string): Promise<'accepted' | 'reauth'>;
  send(userId: string, ip: string): Promise<void>;
  verify(userId: string, code: string, ip: string): Promise<boolean>;
}

/** Caller must authenticate userId from the server-side session, never from the request body. */
export function createEmailVerification(pool: Pool, email: EmailProvider, otpKey: Buffer, rateKey: Buffer): EmailVerification {
  if (otpKey.length < 32 || rateKey.length < 32 || otpKey.equals(rateKey)) throw new Error('Invalid email verification keys.');
  async function allowed(userId: string, ip: string, now: Date, operation: 'send' | 'verify'): Promise<boolean> {
    const a = await consumeRateLimit({ pool, key: rateKey, scope: operation === 'send' ? 'email-send-ip' : 'email-verify-ip', identifier: ip, max: operation === 'send' ? 20 : 50, windowMs: 900000, now });
    const b = await consumeRateLimit({ pool, key: rateKey, scope: operation === 'send' ? 'email-send-user' : 'email-verify-user', identifier: userId, max: operation === 'send' ? 3 : 10, windowMs: 900000, now });
    return a && b;
  }
  return {
    async add(userId, token, address, ip) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return 'reauth';
      const normalized = address.trim().toLowerCase();
      if (Joi.string().email({ tlds: { allow: false } }).max(254).required().validate(normalized).error) throw new Error('Invalid email address.');
      const now = new Date();
      const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-ip', identifier: ip, max: 20, windowMs: 900000, now });
      const userOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-user', identifier: userId, max: 5, windowMs: 900000, now });
      const targetOk = await consumeRateLimit({ pool, key: rateKey, scope: 'email-add-contact', identifier: normalized, max: 5, windowMs: 3600000, now });
      if (!ipOk || !userOk || !targetOk) return 'accepted';
      const tokenHash = createHash('sha256').update(token, 'ascii').digest();
      const contactId = randomUUID(), challengeId = randomUUID(), code = generateChallengeCode();
      const digest = digestChallengeCode(otpKey, { challengeId, contactId, purpose: 'email_verification' }, code);
      const connection = await pool.getConnection();
      let deliver = false;
      try {
        await connection.beginTransaction();
        try {
          // Session creation is the recent-auth event. Refresh does not extend this window.
          const [sessions] = await connection.execute<SessionRow[]>("SELECT s.user_id FROM refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id JOIN users u ON u.id = s.user_id WHERE r.token_hash = ? AND r.consumed_at IS NULL AND r.revoked_at IS NULL AND r.expires_at > ? AND s.status = 'active' AND s.expires_at > ? AND s.created_at >= ? AND u.account_status = 'active' FOR UPDATE", [tokenHash, now, now, new Date(now.getTime() - 600000)]);
          if (!sessions[0] || sessions[0].user_id !== userId) { await connection.rollback(); return 'reauth'; }
          const [existing] = await connection.execute<Contact[]>("SELECT id, value FROM user_contacts WHERE user_id = ? AND type = 'email' LIMIT 1 FOR UPDATE", [userId]);
          if (!existing[0]) {
            await connection.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, is_primary) VALUES (?, ?, 'email', ?, ?, 0)", [contactId, userId, normalized, Buffer.from(normalized)]);
            await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'email_verification', ?, ?, 0, 5)", [challengeId, userId, contactId, Buffer.from(digest), new Date(now.getTime() + 600000)]);
            deliver = true;
          }
          await connection.commit();
        } catch (error) {
          try { await connection.rollback(); } catch { /* Preserve original failure. */ }
          if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return 'accepted';
          throw error;
        }
      } finally { connection.release(); }
      if (deliver) { try { await email.sendVerificationCode(normalized, code); } catch { /* Never expose provider details. */ } }
      return 'accepted';
    },
    async send(userId, ip) {
      const now = new Date();
      if (!await allowed(userId, ip, now, 'send')) return;
      const connection = await pool.getConnection();
      let to: string | undefined, code: string | undefined;
      try {
        await connection.beginTransaction();
        try {
          const [rows] = await connection.execute<Contact[]>("SELECT c.id, c.value FROM user_contacts c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.type = 'email' AND c.verified_at IS NULL AND u.account_status = 'active' ORDER BY c.created_at, c.id LIMIT 1 FOR UPDATE", [userId]);
          const contact = rows[0];
          if (contact) {
            const id = randomUUID(); code = generateChallengeCode(); to = contact.value;
            const digest = digestChallengeCode(otpKey, { challengeId: id, contactId: contact.id, purpose: 'email_verification' }, code);
            await connection.execute("UPDATE auth_challenges SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ? AND contact_id = ? AND purpose = 'email_verification' AND consumed_at IS NULL", [now, userId, contact.id]);
            await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'email_verification', ?, ?, 0, 5)", [id, userId, contact.id, Buffer.from(digest), new Date(now.getTime() + 600000)]);
          }
          await connection.commit();
        } catch (error) { try { await connection.rollback(); } catch { /* Preserve original failure. */ } throw error; }
      } finally { connection.release(); }
      if (to && code) { try { await email.sendVerificationCode(to, code); } catch { /* Generic response; never expose provider details. */ } }
    },
    async verify(userId, code, ip) {
      const now = new Date();
      if (!await allowed(userId, ip, now, 'verify')) return false;
      const [rows] = await pool.execute<Challenge[]>("SELECT a.id, a.contact_id FROM auth_challenges a JOIN user_contacts c ON c.id = a.contact_id AND c.user_id = a.user_id WHERE a.user_id = ? AND a.purpose = 'email_verification' AND c.type = 'email' AND c.verified_at IS NULL AND a.consumed_at IS NULL ORDER BY a.created_at DESC, a.id DESC LIMIT 1", [userId]);
      const challenge = rows[0];
      if (!challenge) return false;
      return verifyContact({ pool, key: otpKey, userId, contactId: challenge.contact_id, challengeId: challenge.id, type: 'email', code, now });
    }
  };
}
