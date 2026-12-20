import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { SmsProvider } from '../sms/sms-provider.js';
import { consumeRateLimit } from '../security/mysql-rate-limit.js';
import { digestChallengeCode, generateChallengeCode } from './challenge-code.js';
import { InvalidRegistrationError, registerAccount, type RegistrationInput } from './register-account.js';
import { verifyContact } from './verify-contact.js';
import { classifyRegistrationError, type RegistrationDiagnostic } from './registration-diagnostic.js';

interface Flow extends RowDataPacket { user_id: string; contact_id: string; challenge_id: string; phone: string; }
const validToken = (token: string) => /^[A-Za-z0-9_-]{43}$/.test(token);
const hashToken = (token: string) => createHash('sha256').update(token, 'ascii').digest();
export interface RegistrationService {
  start(input: RegistrationInput, ip: string): Promise<string>;
  verify(token: string, code: string, ip: string): Promise<boolean>;
  resend(token: string, ip: string): Promise<void>;
}

/** This is experimental until real policy versions, MariaDB concurrency and delivery are tested. */
export function createRegistrationService(pool: Pool, sms: SmsProvider, otpKey: Buffer, rateKey: Buffer, localFakeSms = false, diagnostic?: RegistrationDiagnostic): RegistrationService {
  if (otpKey.length < 32 || rateKey.length < 32) throw new Error('Invalid registration configuration.');
  async function findFlow(token: string, now: Date): Promise<Flow | undefined> {
    const [rows] = await pool.execute<Flow[]>("SELECT f.user_id, f.contact_id, f.challenge_id, c.value AS phone FROM registration_flows f JOIN user_contacts c ON c.id = f.contact_id AND c.user_id = f.user_id JOIN users u ON u.id = f.user_id WHERE f.token_hash = ? AND f.consumed_at IS NULL AND f.expires_at > ? AND c.type = 'phone' AND u.account_status = 'pending' LIMIT 1", [hashToken(token), now]);
    return rows[0];
  }
  return {
    async start(input, ip) {
      let stage: 'validation' | 'rate_limit' | 'account_creation' = 'validation';
      try {
      const now = new Date();
      const phone = parsePhoneNumberFromString(input.phone.trim(), 'IR');
      if (!phone || phone.country !== 'IR' || phone.getType() !== 'MOBILE' || !phone.isValid()) throw new InvalidRegistrationError();
      const token = randomBytes(32).toString('base64url');
      stage = 'rate_limit';
      const ipAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'register-ip', identifier: ip, max: 20, windowMs: 3600000, now });
      const contactAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'register-contact', identifier: phone.number, max: 3, windowMs: 3600000, now });
      if (!ipAllowed || !contactAllowed) return token;
      stage = 'account_creation';
      try { await registerAccount({ pool, sms, key: otpKey, input, now, flowTokenHash: hashToken(token), ...(localFakeSms ? { codeGenerator: () => '012345' } : {}) }); }
      catch (error) {
        // Duplicate contact is intentionally indistinguishable at the HTTP boundary.
        if (!(error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY')) throw error;
      }
      return token;
      } catch (error) { diagnostic?.(stage, classifyRegistrationError(error)); throw error; }
    },
    async verify(token, code, ip) {
      if (!validToken(token)) return false;
      const now = new Date();
      const ipAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'verify-ip', identifier: ip, max: 50, windowMs: 900000, now });
      const flowAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'verify-contact', identifier: token, max: 10, windowMs: 900000, now });
      if (!ipAllowed || !flowAllowed) return false;
      const flow = await findFlow(token, now);
      if (!flow) return false;
      try { return await verifyContact({ pool, key: otpKey, userId: flow.user_id, contactId: flow.contact_id, challengeId: flow.challenge_id, type: 'phone', code: localFakeSms && code === '12345' ? '012345' : code, now, flowTokenHash: hashToken(token) }); }
      catch (error) { if (error instanceof Error && error.message === 'Registration flow is unavailable.') return false; throw error; }
    },
    async resend(token, ip) {
      if (!validToken(token)) return;
      const now = new Date();
      const ipAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'register-ip', identifier: ip, max: 20, windowMs: 3600000, now });
      const flowAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'resend-flow', identifier: token, max: 3, windowMs: 600000, now });
      if (!ipAllowed || !flowAllowed) return;
      const flow = await findFlow(token, now);
      if (!flow) return;
      const challengeId = randomUUID(), code = localFakeSms ? '012345' : generateChallengeCode();
      const digest = digestChallengeCode(otpKey, { challengeId, contactId: flow.contact_id, purpose: 'phone_verification' }, code);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          // Lock challenge before flow, matching the verification lock order.
          await connection.execute('SELECT id FROM auth_challenges WHERE id = ? FOR UPDATE', [flow.challenge_id]);
          const [rows] = await connection.execute<Flow[]>('SELECT user_id, contact_id, challenge_id FROM registration_flows WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? FOR UPDATE', [hashToken(token), now]);
          if (!rows[0] || rows[0].challenge_id !== flow.challenge_id || rows[0].user_id !== flow.user_id || rows[0].contact_id !== flow.contact_id) { await connection.rollback(); return; }
          await connection.execute('UPDATE auth_challenges SET consumed_at = COALESCE(consumed_at, ?) WHERE id = ?', [now, flow.challenge_id]);
          await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'phone_verification', ?, ?, 0, 5)", [challengeId, flow.user_id, flow.contact_id, Buffer.from(digest), new Date(now.getTime() + 600000)]);
          await connection.execute('UPDATE registration_flows SET challenge_id = ? WHERE token_hash = ?', [challengeId, hashToken(token)]);
          await connection.commit();
        } catch (error) { try { await connection.rollback(); } catch { /* Preserve failure. */ } throw error; }
      } finally { connection.release(); }
      try { await sms.sendVerificationCode(flow.phone, code); } catch { /* Same generic response regardless of delivery. */ }
    }
  };
}
