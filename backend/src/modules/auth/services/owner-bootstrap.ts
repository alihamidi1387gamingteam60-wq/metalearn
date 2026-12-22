import { TEMPORARY_PHONE_DELIVERY_CODE, TEMPORARY_PHONE_ACCEPTED_CODE } from '../support/temporary-phone.js';
import { randomUUID } from 'node:crypto';
import { requiredEmailSchema } from '../validators/email-address-validators.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { EmailProvider } from '../../email/email-provider.js';
import type { SmsProvider } from '../../sms/sms-provider.js';
import { verifyPassword } from '../support/password.js';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';
import { digestChallengeCode, generateChallengeCode, matchesChallengeCode } from '../support/challenge-code.js';

type Type = 'email' | 'phone';
interface Contact extends RowDataPacket { id: string; user_id: string; type: Type; value: string; normalized_value: Buffer; verified_at: Date | null; account_status: string; }
interface Count extends RowDataPacket { count: number; }
interface Credential extends RowDataPacket { password_hash: string; }
export function normalizeOwnerIdentifier(input: string): { type: Type; value: string } | null {
  const value = input.trim().toLowerCase();
  if (value.includes('@')) return value.endsWith('@gmail.com') && !requiredEmailSchema.validate(value).error ? { type: 'email', value } : null;
  const phone = parsePhoneNumberFromString(value, 'IR');
  return phone?.country === 'IR' && phone.isValid() && phone.getType() === 'MOBILE' ? { type: 'phone', value: phone.number } : null;
}
function eligible(rows: Contact[], selected: Contact): boolean {
  return rows.some(c => c.id === selected.id && c.type === selected.type && c.verified_at && c.normalized_value.equals(selected.normalized_value)) &&
    rows.some(c => c.type === 'email' && c.verified_at && normalizeOwnerIdentifier(c.normalized_value.toString())?.type === 'email') &&
    rows.some(c => c.type === 'phone' && c.verified_at && normalizeOwnerIdentifier(c.normalized_value.toString())?.type === 'phone');
}
/** CLI-only, in-memory challenge. No database transaction is held while awaiting an operator. */
export async function bootstrapOwner(options: { pool: Pool; email: EmailProvider; sms: SmsProvider; key: Buffer; rateKey: Buffer; identifier: string; askPassword: () => Promise<string>; confirm: () => Promise<boolean>; askCode: () => Promise<string>; now?: () => Date }): Promise<void> {
  const { pool, email, sms, key, rateKey, askPassword, confirm, askCode } = options, now = options.now ?? (() => new Date());
  if (key.length < 32 || rateKey.length < 32 || key.equals(rateKey)) throw new Error('Invalid challenge keys.');
  const input = normalizeOwnerIdentifier(options.identifier);
  if (!input) throw new Error('Enter a valid Gmail or mobile number.');
  const [owners] = await pool.execute<Count[]>('SELECT COUNT(*) AS count FROM platform_owner');
  if (Number(owners[0]?.count) !== 0) throw new Error('Owner already exists; bootstrap is disabled.');
  const [matches] = await pool.execute<Contact[]>("SELECT c.id, c.user_id, c.type, c.value, c.normalized_value, c.verified_at, u.account_status FROM user_contacts c JOIN users u ON u.id = c.user_id WHERE c.type = ? AND c.normalized_value = ? AND c.verified_at IS NOT NULL AND u.account_status = 'active'", [input.type, Buffer.from(input.value)]);
  const selected = matches[0];
  if (!selected || matches.length !== 1 || normalizeOwnerIdentifier(selected.value)?.value !== input.value) throw new Error('Eligible active account not found.');
  if (!await consumeRateLimit({ pool, key: rateKey, scope: 'owner-password', identifier: selected.user_id, max: 10, windowMs: 900000, now: now() })) throw new Error('Too many password attempts; try later.');
  const [credentials] = await pool.execute<Credential[]>('SELECT password_hash FROM password_credentials WHERE user_id = ?', [selected.user_id]);
  const passwordHash = credentials[0]?.password_hash;
  const password = await askPassword();
  if (!passwordHash || !await verifyPassword(passwordHash, password)) throw new Error('Account password is invalid or not configured.');
  if (!await confirm()) throw new Error('Owner bootstrap cancelled.');
  const [contacts] = await pool.execute<Contact[]>('SELECT id, user_id, type, value, normalized_value, verified_at FROM user_contacts WHERE user_id = ?', [selected.user_id]);
  if (!eligible(contacts, selected)) throw new Error('A verified Gmail and a verified mobile are both required.');
  const id = randomUUID(), code = input.type === 'email' ? generateChallengeCode() : TEMPORARY_PHONE_DELIVERY_CODE;
  const binding = { challengeId: id, contactId: selected.id, purpose: input.type === 'email' ? 'email_verification' as const : 'phone_verification' as const };
  const digest = digestChallengeCode(key, binding, code), expiry = now().getTime() + 600000;
  if (input.type === 'email') {
    if (!await consumeRateLimit({ pool, key: rateKey, scope: 'owner-email-send', identifier: selected.user_id, max: 5, windowMs: 3600000, now: now() })) throw new Error('Too many email requests; try later.');
    await email.sendVerificationCode(selected.value, code);
  }
  else await sms.sendVerificationCode(selected.value, code);
  let ok = false;
  for (let attempts = 0; attempts < (input.type === 'email' ? 5 : 1); attempts++) {
    const answer = (await askCode()).trim();
    if (input.type === 'email' && !await consumeRateLimit({ pool, key: rateKey, scope: 'owner-email-verify', identifier: selected.user_id, max: 10, windowMs: 3600000, now: now() })) throw new Error('Too many verification attempts; try later.');
    if (input.type === 'phone' ? answer === TEMPORARY_PHONE_ACCEPTED_CODE : now().getTime() < expiry && matchesChallengeCode(key, binding, answer, digest)) { ok = true; break; }
  }
  if (!ok || (input.type === 'email' && now().getTime() >= expiry)) throw new Error('Verification failed or expired.');
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    try {
      const [users] = await db.execute<Contact[]>("SELECT id, account_status FROM users WHERE id = ? FOR UPDATE", [selected.user_id]);
      if (users[0]?.account_status !== 'active') throw new Error('Account no longer active.');
      const [currentCredentials] = await db.execute<Credential[]>('SELECT password_hash FROM password_credentials WHERE user_id = ? FOR UPDATE', [selected.user_id]);
      if (currentCredentials[0]?.password_hash !== passwordHash) throw new Error('Password changed; start again.');
      const [current] = await db.execute<Contact[]>('SELECT id, user_id, type, value, normalized_value, verified_at FROM user_contacts WHERE user_id = ? FOR UPDATE', [selected.user_id]);
      if (!eligible(current, selected)) throw new Error('Contacts changed; start again.');
      if (input.type === 'email' && now().getTime() >= expiry) throw new Error('Verification expired; start again.');
      // The fixed singleton primary key and CHECK constraint arbitrate concurrent attempts.
      await db.execute('INSERT INTO platform_owner (singleton, user_id) VALUES (1, ?)', [selected.user_id]);
      // Revoke earlier sessions so elevation requires a new login.
      await db.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?", [now(), selected.user_id]);
      await db.execute('UPDATE refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id SET r.revoked_at = COALESCE(r.revoked_at, ?) WHERE s.user_id = ?', [now(), selected.user_id]);
      await db.commit();
    } catch (error) { try { await db.rollback(); } catch {} throw error; }
  } finally { db.release(); }
}
