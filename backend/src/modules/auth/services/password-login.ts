import { randomBytes } from 'node:crypto';
import { DEFAULT_TOKEN_LIFETIMES, type TokenLifetimes } from '../../../config/token-lifetimes.js';
import { requiredEmailSchema } from '../validators/email-address-validators.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { hashPassword, verifyPassword } from '../support/password.js';
import { AccountSuspendedError, issueSession, readSession, readAccessSession, revokeSession, revokeAllSessions, rotateSession, type NewSession } from '../repositories/session-store.js';
import type { AccessTokens } from '../support/access-token.js';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';

interface Credential extends RowDataPacket { user_id: string; contact_id: string; password_hash: string; account_status: string; }
export interface AuthUser { createdAt?: string; id: string; displayName: string; avatarId?: number | null; avatarPhotoKey?: string | null; email: string | null; phone: string | null; emailVerified: boolean; phoneVerified: boolean; }
export interface PasswordAuth {
  login(identifier: string, password: string, ip: string): Promise<{ session: NewSession; user: AuthUser } | null>;
  me(token: string): Promise<AuthUser | null>;
  refresh(token: string): Promise<{ session: NewSession; user: AuthUser } | null>;
  logout(token: string): Promise<void>;
  logoutAll(token: string): Promise<void>;
}

function normalizeIdentifier(value: string): { type: 'email' | 'phone'; value: string } | null {
  const trimmed = value.trim();
  if (trimmed.includes('@')) {
    const value = trimmed.toLowerCase();
    return requiredEmailSchema.validate(value).error ? null : { type: 'email', value };
  }
  const phone = parsePhoneNumberFromString(trimmed, 'IR');
  return phone?.country === 'IR' && phone.isValid() && phone.getType() === 'MOBILE' ? { type: 'phone', value: phone.number } : null;
}

/** Requires an independent 32-byte rate limit HMAC key and a shared database. */
export async function createPasswordAuth(pool: Pool, rateKey: Buffer, accessTokens: AccessTokens, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<PasswordAuth> {
  if (rateKey.length < 32) throw new Error('Invalid rate limiting key.');
  const dummyHash = await hashPassword(`Aa1${randomBytes(32).toString('base64url')}`);
  return {
    async login(identifier, password, ip) {
      const now = new Date();
      const normalized = normalizeIdentifier(identifier);
      const ipAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'login-ip', identifier: ip, max: 30, windowMs: 15 * 60_000, now });
      if (!ipAllowed) return null;
      const contactAllowed = await consumeRateLimit({ pool, key: rateKey, scope: 'login-contact', identifier: normalized ? `${normalized.type}:${normalized.value}` : 'invalid', max: 10, windowMs: 15 * 60_000, now });
      let credential: Credential | undefined;
      if (normalized) {
        const [rows] = await pool.execute<Credential[]>("SELECT p.user_id, c.id AS contact_id, p.password_hash, u.account_status FROM password_credentials p JOIN users u ON u.id = p.user_id JOIN user_contacts c ON c.user_id = u.id WHERE c.type = ? AND c.normalized_value = ? AND c.verified_at IS NOT NULL AND u.account_status IN ('active','suspended') LIMIT 1", [normalized.type, Buffer.from(normalized.value)]);
        credential = rows[0];
      }
      // Perform a password verification even for absent/ineligible identifiers and throttled requests.
      const matches = await verifyPassword(credential?.password_hash ?? dummyHash, password);
      if (!contactAllowed || !matches || !credential) return null;
      if (credential.account_status === 'suspended') throw new AccountSuspendedError();
      let session: NewSession;
      try { session = await issueSession(pool, credential.user_id, now, { contactId: credential.contact_id, passwordHash: credential.password_hash }, lifetimes); }
      catch (error) {
        if (error instanceof Error && ['Account is not active.', 'Credential changed.'].includes(error.message)) return null;
        throw error;
      }
      const user = await readSession(pool, session.token, now);
      if (!user) { await revokeSession(pool, session.token, now); return null; }
      return { session, user };
    },
    async me(token) { const claims = await accessTokens.verify(token); return claims ? readAccessSession(pool, claims.sessionId, claims.userId, new Date()) : null; },
    async refresh(token) {
      const now = new Date();
      const session = await rotateSession(pool, token, now, lifetimes);
      if (!session) return null;
      const user = await readSession(pool, session.token, now);
      if (!user) { await revokeSession(pool, session.token, now); return null; }
      return { session, user };
    },
    logout(token) { return revokeSession(pool, token, new Date()); },
    logoutAll(token) { return revokeAllSessions(pool, token, new Date()); }
  };
}
