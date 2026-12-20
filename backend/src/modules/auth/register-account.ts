import { randomUUID } from 'node:crypto';
import type { Pool } from 'mysql2/promise';
import Joi from 'joi';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { SmsProvider } from '../sms/sms-provider.js';
import { digestChallengeCode, generateChallengeCode } from './challenge-code.js';
import { hashPassword, isValidPassword } from './password.js';

export interface RegistrationInput {
  fullName: string; phone: string; email?: string; password: string;
  termsAccepted: boolean; privacyAccepted: boolean; termsVersion: string; privacyVersion: string;
}
export interface RegistrationPolicy { termsVersion: string; privacyVersion: string; }
export class InvalidRegistrationError extends Error { constructor() { super('Invalid registration.'); this.name = 'InvalidRegistrationError'; } }

const emailSchema = Joi.string().email({ tlds: { allow: false } }).max(254).required();
const versionSchema = Joi.string().max(64).pattern(/^[A-Za-z0-9._-]+$/).required();

/** The policy versions must reference actual published policies, never placeholder consent. */
export async function registerAccount(options: {
  pool: Pool; sms: SmsProvider; key: Buffer; input: RegistrationInput; policy: RegistrationPolicy; now: Date; flowTokenHash?: Buffer;
}): Promise<{ userId: string; phoneId: string; challengeId: string }> {
  const { pool, sms, key, input, policy, now, flowTokenHash } = options;
  if (!input || typeof input.fullName !== 'string' || typeof input.phone !== 'string' || typeof input.password !== 'string' ||
      (input.email !== undefined && typeof input.email !== 'string') ||
      input.termsAccepted !== true || input.privacyAccepted !== true ||
      versionSchema.validate(policy.termsVersion).error || versionSchema.validate(policy.privacyVersion).error ||
      input.termsVersion !== policy.termsVersion || input.privacyVersion !== policy.privacyVersion ||
      !Number.isFinite(now.getTime()) || key.length < 32 || (flowTokenHash !== undefined && flowTokenHash.length !== 32)) throw new InvalidRegistrationError();
  const fullName = input.fullName.trim();
  if (Array.from(fullName).length < 1 || Array.from(fullName).length > 120 || !isValidPassword(input.password)) throw new InvalidRegistrationError();
  const phone = parsePhoneNumberFromString(input.phone.trim(), 'IR');
  if (!phone || phone.country !== 'IR' || phone.getType() !== 'MOBILE' || !phone.isValid()) throw new InvalidRegistrationError();
  const phoneValue = phone.number;
  const email = input.email?.trim().toLowerCase() || undefined;
  if (email && emailSchema.validate(email).error) throw new InvalidRegistrationError();
  const userId = randomUUID(), phoneId = randomUUID(), challengeId = randomUUID();
  const passwordId = randomUUID(), code = generateChallengeCode();
  const digest = digestChallengeCode(key, { challengeId, contactId: phoneId, purpose: 'phone_verification' }, code);
  const passwordHash = await hashPassword(input.password);
  const expires = new Date(now.getTime() + 10 * 60_000);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    try {
      await connection.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, ?, 'pending')", [userId, fullName]);
      await connection.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, is_primary) VALUES (?, ?, 'phone', ?, ?, 1)", [phoneId, userId, phoneValue, Buffer.from(phoneValue)]);
      if (email) await connection.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, is_primary) VALUES (?, ?, 'email', ?, ?, 0)", [randomUUID(), userId, email, Buffer.from(email)]);
      await connection.execute('INSERT INTO password_credentials (id, user_id, password_hash, password_changed_at) VALUES (?, ?, ?, ?)', [passwordId, userId, passwordHash, now]);
      await connection.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'user')", [userId]);
      await connection.execute("INSERT INTO user_consents (id, user_id, consent_type, policy_version, accepted_at) VALUES (?, ?, 'terms', ?, ?), (?, ?, 'privacy', ?, ?)", [randomUUID(), userId, policy.termsVersion, now, randomUUID(), userId, policy.privacyVersion, now]);
      await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'phone_verification', ?, ?, 0, 5)", [challengeId, userId, phoneId, Buffer.from(digest), expires]);
      if (flowTokenHash) await connection.execute('INSERT INTO registration_flows (token_hash, user_id, contact_id, challenge_id, expires_at) VALUES (?, ?, ?, ?, ?)', [flowTokenHash, userId, phoneId, challengeId, new Date(now.getTime() + 30 * 60_000)]);
      await connection.commit();
    } catch (error) {
      try { await connection.rollback(); } catch { /* Preserve original failure. */ }
      throw error;
    }
  } finally { connection.release(); }
  // A provider acceptance is not delivery; failure leaves an inactive account and requires a secure resend flow.
  if (flowTokenHash) {
    // Delivery failures must not expose whether a contact is registered. The scoped resend flow may retry.
    try { await sms.sendVerificationCode(phoneValue, code); } catch { /* No provider details in responses or logs. */ }
  } else { await sms.sendVerificationCode(phoneValue, code); }
  return { userId, phoneId, challengeId };
}
