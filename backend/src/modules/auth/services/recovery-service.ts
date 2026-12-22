import { TEMPORARY_PHONE_DELIVERY_CODE, TEMPORARY_PHONE_ACCEPTED_CODE } from '../support/temporary-phone.js';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { requiredEmailSchema } from '../validators/email-address-validators.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { SmsProvider } from '../../sms/sms-provider.js';
import type { EmailProvider } from '../../email/email-provider.js';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';
import { digestChallengeCode, generateChallengeCode } from '../support/challenge-code.js';
import { consumeChallenge } from '../support/challenge-lifecycle.js';
import { createMysqlChallengeStore } from '../repositories/mysql-challenge-store.js';
import { hashPassword, isValidPassword } from '../support/password.js';
import { classifyRegistrationError } from '../support/registration-diagnostic.js';

export type RecoveryDiagnostic = (stage: 'rate_limit' | 'contact_lookup' | 'challenge_create', detail: string) => void;

interface Contact extends RowDataPacket { user_id: string; contact_id: string; value: string; }
interface Flow extends RowDataPacket { user_id: string; contact_id: string; challenge_id: string; contact_type?: 'phone' | 'email'; }
interface Grant extends RowDataPacket { user_id: string; }
const validToken = (token: string) => /^[A-Za-z0-9_-]{43}$/.test(token);
const hashToken = (token: string) => createHash('sha256').update(token, 'ascii').digest();
const newToken = () => randomBytes(32).toString('base64url');
function normalize(identifier: string): { type: 'email' | 'phone'; value: string } | null {
  const value = identifier.trim();
  if (value.includes('@')) {
    const email = value.toLowerCase();
    return requiredEmailSchema.validate(email).error ? null : { type: 'email', value: email };
  }
  const phone = parsePhoneNumberFromString(value, 'IR');
  return phone?.country === 'IR' && phone.isValid() && phone.getType() === 'MOBILE' ? { type: 'phone', value: phone.number } : null;
}
export interface RecoveryService {
  request(identifier: string, channel: 'phone' | 'email', ip: string): Promise<string>;
  verify(flow: string, code: string, ip: string): Promise<string | null>;
  reset(grant: string, password: string, ip: string): Promise<boolean>;
}
/** Experimental: no public endpoint should expose whether a contact or destination exists. */
export function createRecoveryService(pool: Pool, sms: SmsProvider, email: EmailProvider, otpKey: Buffer, rateKey: Buffer, diagnostic?: RecoveryDiagnostic): RecoveryService {
  if (otpKey.length < 32 || rateKey.length < 32 || otpKey.equals(rateKey)) throw new Error('Invalid recovery keys.');
  return {
    async request(identifier, channel, ip) {
      let stage: 'rate_limit' | 'contact_lookup' | 'challenge_create' = 'rate_limit';
      try {
      const now = new Date(), token = newToken(), normalized = normalize(identifier);
      if (channel === 'email') {
        const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-ip', identifier: ip, max: 20, windowMs: 3600000, now });
        const contactOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-contact', identifier: normalized ? `${normalized.type}:${normalized.value}` : 'invalid', max: 5, windowMs: 3600000, now });
        if (!ipOk || !contactOk) return token;
      }
      if (!normalized) return token;
      stage = 'contact_lookup';
      const [rows] = await pool.execute<Contact[]>("SELECT u.id AS user_id, dest.id AS contact_id, dest.value FROM user_contacts source JOIN users u ON u.id = source.user_id JOIN user_contacts dest ON dest.user_id = u.id WHERE source.type = ? AND source.normalized_value = ? AND source.verified_at IS NOT NULL AND u.account_status = 'active' AND dest.type = ? AND dest.verified_at IS NOT NULL ORDER BY dest.is_primary DESC, dest.created_at, dest.id LIMIT 1", [normalized.type, Buffer.from(normalized.value), channel]);
      const contact = rows[0];
      if (!contact) return token;
      stage = 'challenge_create';
      const challengeId = randomUUID(), code = channel === 'phone' ? TEMPORARY_PHONE_DELIVERY_CODE : generateChallengeCode();
      const digest = digestChallengeCode(otpKey, { challengeId, contactId: contact.contact_id, purpose: 'password_recovery' }, code);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          const [eligible] = await connection.execute<Contact[]>("SELECT u.id AS user_id, c.id AS contact_id, c.value FROM users u JOIN user_contacts c ON c.user_id = u.id WHERE u.id = ? AND u.account_status = 'active' AND c.id = ? AND c.type = ? AND c.verified_at IS NOT NULL FOR UPDATE", [contact.user_id, contact.contact_id, channel]);
          if (!eligible[0] || eligible[0].value !== contact.value) { await connection.rollback(); return token; }
          await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'password_recovery', ?, ?, 0, 5)", [challengeId, contact.user_id, contact.contact_id, Buffer.from(digest), new Date(now.getTime() + 600000)]);
          await connection.execute('INSERT INTO recovery_flows (token_hash, user_id, contact_id, challenge_id, expires_at) VALUES (?, ?, ?, ?, ?)', [hashToken(token), contact.user_id, contact.contact_id, challengeId, new Date(now.getTime() + 900000)]);
          await connection.commit();
        } catch (error) { try { await connection.rollback(); } catch { /* Preserve error. */ } throw error; }
      } finally { connection.release(); }
      try { if (channel === 'phone') await sms.sendVerificationCode(contact.value, code); else await email.sendRecoveryCode(contact.value, code); } catch { /* Never reveal provider details. */ }
      return token;
      } catch (error) { diagnostic?.(stage, classifyRegistrationError(error)); throw error; }
    },
    async verify(flowToken, code, ip) {
      if (!validToken(flowToken)) return null;
      const now = new Date();
      const [rows] = await pool.execute<Flow[]>('SELECT user_id, contact_id, challenge_id, (SELECT type FROM user_contacts WHERE id = recovery_flows.contact_id) AS contact_type FROM recovery_flows WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? LIMIT 1', [hashToken(flowToken), now]);
      const flow = rows[0]; if (!flow || (flow.contact_type === 'phone' ? code !== TEMPORARY_PHONE_ACCEPTED_CODE : code === TEMPORARY_PHONE_ACCEPTED_CODE)) return null;
      if (flow.contact_type !== 'phone') {
        const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-verify-ip', identifier: ip, max: 50, windowMs: 900000, now });
        const flowOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-verify-flow', identifier: flowToken, max: 10, windowMs: 900000, now });
        if (!ipOk || !flowOk) return null;
      }
      const grant = newToken();
      try {
        const result = await consumeChallenge({ store: createMysqlChallengeStore(pool), key: otpKey, userId: flow.user_id, contactId: flow.contact_id, challengeId: flow.challenge_id, purpose: 'password_recovery', code, now, acceptFixedPhoneCode: flow.contact_type === 'phone',
          onSuccess: async ({ connection }) => {
            const [locked] = await connection.execute<Flow[]>("SELECT f.user_id, f.contact_id, f.challenge_id FROM recovery_flows f JOIN users u ON u.id = f.user_id JOIN user_contacts c ON c.id = f.contact_id AND c.user_id = u.id WHERE f.token_hash = ? AND f.consumed_at IS NULL AND f.expires_at > ? AND u.account_status = 'active' AND c.verified_at IS NOT NULL FOR UPDATE", [hashToken(flowToken), now]);
            if (!locked[0] || locked[0].user_id !== flow.user_id || locked[0].contact_id !== flow.contact_id || locked[0].challenge_id !== flow.challenge_id) throw new Error('Recovery flow unavailable.');
            await connection.execute('UPDATE recovery_flows SET consumed_at = ? WHERE token_hash = ?', [now, hashToken(flowToken)]);
            await connection.execute('INSERT INTO password_reset_grants (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [hashToken(grant), flow.user_id, new Date(now.getTime() + 600000)]);
          }
        });
        return result.ok ? grant : null;
      } catch (error) { if (error instanceof Error && error.message === 'Recovery flow unavailable.') return null; throw error; }
    },
    async reset(grant, password, ip) {
      if (!validToken(grant) || !isValidPassword(password)) return false;
      const now = new Date();
      const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-reset-ip', identifier: ip, max: 30, windowMs: 900000, now });
      const grantOk = await consumeRateLimit({ pool, key: rateKey, scope: 'recovery-reset-grant', identifier: grant, max: 5, windowMs: 900000, now });
      if (!ipOk || !grantOk) return false;
      const passwordHash = await hashPassword(password);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          const [rows] = await connection.execute<Grant[]>("SELECT g.user_id FROM password_reset_grants g JOIN users u ON u.id = g.user_id WHERE g.token_hash = ? AND g.consumed_at IS NULL AND g.expires_at > ? AND u.account_status = 'active' FOR UPDATE", [hashToken(grant), now]);
          if (!rows[0]) { await connection.rollback(); return false; }
          const userId = rows[0].user_id;
          await connection.execute('INSERT INTO password_credentials (id, user_id, password_hash, password_changed_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), password_changed_at = VALUES(password_changed_at)', [randomUUID(), userId, passwordHash, now]);
          await connection.execute('UPDATE password_reset_grants SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ?', [now, userId]);
          await connection.execute('UPDATE recovery_flows SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ?', [now, userId]);
          await connection.execute("UPDATE auth_challenges SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ? AND purpose = 'password_recovery'", [now, userId]);
          await connection.execute('UPDATE refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id SET r.revoked_at = COALESCE(r.revoked_at, ?) WHERE s.user_id = ?', [now, userId]);
          await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?", [now, userId]);
          // Record an event atomically. A separate worker resolves a verified phone and sends it.
          await connection.execute("INSERT INTO security_notifications (id, user_id, event, status, attempts, available_at) VALUES (?, ?, 'password_changed', 'pending', 0, ?)", [randomUUID(), userId, now]);
          await connection.commit();
          return true;
        } catch (error) { try { await connection.rollback(); } catch { /* Preserve error. */ } throw error; }
      } finally { connection.release(); }
    }
  };
}
