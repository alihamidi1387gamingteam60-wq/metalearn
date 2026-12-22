import { TEMPORARY_PHONE_DELIVERY_CODE } from '../support/temporary-phone.js';
import { randomUUID } from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { SmsProvider } from '../../sms/sms-provider.js';
import type { RegistrationInput } from './register-account.js';
import { digestChallengeCode } from '../support/challenge-code.js';
import { hashPassword } from '../support/password.js';

interface Contact extends RowDataPacket { contact_id: string; user_id: string; account_status: string; verified_at: Date | null; }
interface Flow extends RowDataPacket { expires_at: Date; consumed_at: Date | null; }
interface Count extends RowDataPacket { count: number; }
/** Reuse only an expired, never-verified, isolated pending registration. No existing account is deleted. */
export async function restartExpiredRegistration(pool: Pool, sms: SmsProvider, key: Buffer, input: RegistrationInput, tokenHash: Buffer, now: Date): Promise<boolean> {
  const phone = parsePhoneNumberFromString(input.phone.trim(), 'IR');
  if (!phone || phone.country !== 'IR' || phone.getType() !== 'MOBILE' || !phone.isValid() || tokenHash.length !== 32) return false;
  const connection = await pool.getConnection(); let started = false;
  try {
    await connection.beginTransaction();
    try {
      const [contacts] = await connection.execute<Contact[]>("SELECT c.id AS contact_id, c.user_id, c.verified_at, u.account_status FROM user_contacts c JOIN users u ON u.id = c.user_id WHERE c.type = 'phone' AND c.normalized_value = ? FOR UPDATE", [Buffer.from(phone.number)]);
      const owner = contacts[0];
      if (!owner || owner.account_status !== 'pending' || owner.verified_at) { await connection.rollback(); return false; }
      const [flows] = await connection.execute<Flow[]>('SELECT expires_at, consumed_at FROM registration_flows WHERE user_id = ? FOR UPDATE', [owner.user_id]);
      if (!flows.length || flows.some(flow => flow.consumed_at || flow.expires_at.getTime() > now.getTime())) { await connection.rollback(); return false; }
      const [linked] = await connection.execute<Count[]>("SELECT (SELECT COUNT(*) FROM user_contacts WHERE user_id = ?) AS contact_count, (SELECT COUNT(*) FROM auth_sessions WHERE user_id = ?) AS session_count, (SELECT COUNT(*) FROM external_identities WHERE user_id = ?) AS identity_count, (SELECT COUNT(*) FROM user_role_assignments WHERE user_id = ? AND role_id <> 'user') AS elevated_count", [owner.user_id, owner.user_id, owner.user_id, owner.user_id]);
      const state = linked[0];
      if (!state || Number(state.contact_count) !== 1 || Number(state.session_count) !== 0 || Number(state.identity_count) !== 0 || Number(state.elevated_count) !== 0) { await connection.rollback(); return false; }
      const passwordHash = await hashPassword(input.password);
      const [updated] = await connection.execute<ResultSetHeader>('UPDATE password_credentials SET password_hash = ?, password_changed_at = ?, updated_at = ? WHERE user_id = ?', [passwordHash, now, now, owner.user_id]);
      if (updated.affectedRows !== 1) { await connection.rollback(); return false; }
      await connection.execute('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ? AND account_status = \'pending\'', [input.fullName.trim(), now, owner.user_id]);
      const challengeId = randomUUID(), code = TEMPORARY_PHONE_DELIVERY_CODE;
      const digest = digestChallengeCode(key, { challengeId, contactId: owner.contact_id, purpose: 'phone_verification' }, code);
      await connection.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts) VALUES (?, ?, ?, 'phone_verification', ?, ?, 0, 5)", [challengeId, owner.user_id, owner.contact_id, Buffer.from(digest), new Date(now.getTime() + 600000)]);
      await connection.execute('INSERT INTO registration_flows (token_hash, user_id, contact_id, challenge_id, expires_at) VALUES (?, ?, ?, ?, ?)', [tokenHash, owner.user_id, owner.contact_id, challengeId, new Date(now.getTime() + 1800000)]);
      await connection.commit(); started = true;
    } catch (error) { try { await connection.rollback(); } catch {} throw error; }
  } finally { connection.release(); }
  if (started) { try { await sms.sendVerificationCode(phone.number, TEMPORARY_PHONE_DELIVERY_CODE); } catch { /* Preserve generic public response. */ } }
  return started;
}
