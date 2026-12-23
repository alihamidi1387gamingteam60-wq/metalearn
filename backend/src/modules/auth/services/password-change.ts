import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { DEFAULT_TOKEN_LIFETIMES, type TokenLifetimes } from '../../../config/token-lifetimes.js';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';
import { hashPassword, isValidPassword, verifyPassword } from '../support/password.js';
import type { NewSession } from '../repositories/session-store.js';

interface Credential extends RowDataPacket { password_hash: string; }
interface Session extends RowDataPacket { id: string; }
export interface PasswordChange {
  hasPassword(user: string): Promise<boolean>;
  canSetPassword(user: string): Promise<boolean>;
  setInitial(user: string, session: string, refresh: string, password: string, ip: string): Promise<NewSession | null>;
  change(user: string, session: string, refresh: string, oldPassword: string, newPassword: string, ip: string): Promise<NewSession | null>;
}
/** Password operations act on the authenticated account; the current session is replaced atomically. */
export function createPasswordChange(pool: Pool, rateKey: Buffer, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): PasswordChange {
  if (rateKey.length < 32) throw new Error('Invalid rate limiting key.');
  async function allowed(user: string, ip: string, now: Date): Promise<boolean> {
    const ipOk = await consumeRateLimit({ pool, key: rateKey, scope: 'password-change-ip', identifier: ip, max: 30, windowMs: 900000, now });
    const userOk = await consumeRateLimit({ pool, key: rateKey, scope: 'password-change-user', identifier: user, max: 10, windowMs: 900000, now });
    return ipOk && userOk;
  }
  async function save(user: string, session: string, refresh: string, nextHash: string, expectedHash: string | null, now: Date): Promise<NewSession | null> {
    const token = randomBytes(32).toString('base64url'), sessionId = randomUUID();
    const expiresAt = new Date(now.getTime() + lifetimes.sessionSeconds * 1000);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      try {
        const [users] = await connection.execute<RowDataPacket[]>("SELECT id FROM users WHERE id = ? AND account_status = 'active' FOR UPDATE", [user]);
        if (!users[0]) { await connection.rollback(); return null; }
        const [locked] = await connection.execute<Credential[]>('SELECT password_hash FROM password_credentials WHERE user_id = ? FOR UPDATE', [user]);
        if (expectedHash === null ? Boolean(locked[0]) : locked[0]?.password_hash !== expectedHash) { await connection.rollback(); return null; }
        if (expectedHash === null) {
          const [identities] = await connection.execute<RowDataPacket[]>("SELECT id FROM external_identities WHERE user_id = ? AND provider = 'google' LIMIT 1 FOR UPDATE", [user]);
          if (!identities[0]) { await connection.rollback(); return null; }
        }
        const [sessions] = await connection.execute<Session[]>("SELECT s.id FROM auth_sessions s JOIN refresh_tokens r ON r.session_id = s.id WHERE s.id = ? AND s.user_id = ? AND s.status = 'active' AND s.expires_at > ? AND s.last_seen_at > ? AND r.token_hash = ? AND r.consumed_at IS NULL AND r.revoked_at IS NULL AND r.expires_at > ? FOR UPDATE", [session, user, now, new Date(now.getTime() - lifetimes.refreshIdleSeconds * 1000), createHash('sha256').update(refresh, 'ascii').digest(), now]);
        if (!sessions[0]) { await connection.rollback(); return null; }
        if (expectedHash === null) await connection.execute('INSERT INTO password_credentials (id, user_id, password_hash, password_changed_at) VALUES (?, ?, ?, ?)', [randomUUID(), user, nextHash, now]);
        else await connection.execute('UPDATE password_credentials SET password_hash = ?, password_changed_at = ?, updated_at = ? WHERE user_id = ?', [nextHash, now, now, user]);
        await connection.execute('UPDATE password_reset_grants SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ?', [now, user]);
        await connection.execute('UPDATE recovery_flows SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ?', [now, user]);
        await connection.execute("UPDATE auth_challenges SET consumed_at = COALESCE(consumed_at, ?) WHERE user_id = ? AND purpose = 'password_recovery'", [now, user]);
        await connection.execute('UPDATE refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id SET r.revoked_at = COALESCE(r.revoked_at, ?) WHERE s.user_id = ?', [now, user]);
        await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?", [now, user]);
        await connection.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at, created_at) VALUES (?, ?, 'active', ?, ?, ?)", [sessionId, user, now, expiresAt, now]);
        await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [randomUUID(), sessionId, randomUUID(), createHash('sha256').update(token, 'ascii').digest(), expiresAt]);
        await connection.execute("INSERT INTO security_notifications (id, user_id, event, status, attempts, available_at) VALUES (?, ?, 'password_changed', 'pending', 0, ?)", [randomUUID(), user, now]);
        await connection.commit(); return { token, sessionId, userId: user, expiresAt };
      } catch (error) { try { await connection.rollback(); } catch {} throw error; }
    } finally { connection.release(); }
  }
  return {
    async hasPassword(user) {
      const [rows] = await pool.execute<Credential[]>('SELECT password_hash FROM password_credentials WHERE user_id = ? LIMIT 1', [user]);
      return Boolean(rows[0]);
    },
    async canSetPassword(user) {
      const [rows] = await pool.execute<RowDataPacket[]>("SELECT id FROM external_identities WHERE user_id = ? AND provider = 'google' LIMIT 1", [user]);
      return Boolean(rows[0]);
    },
    async setInitial(user, session, refresh, password, ip) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(refresh) || !isValidPassword(password)) return null;
      const now = new Date();
      if (!await allowed(user, ip, now)) return null;
      return save(user, session, refresh, await hashPassword(password), null, now);
    },
    async change(user, session, refresh, oldPassword, newPassword, ip) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(refresh) || Buffer.byteLength(oldPassword, 'utf8') > 512 || !isValidPassword(newPassword)) return null;
      const now = new Date();
      if (!await allowed(user, ip, now)) return null;
      const [credentials] = await pool.execute<Credential[]>('SELECT password_hash FROM password_credentials WHERE user_id = ? LIMIT 1', [user]);
      const expectedHash = credentials[0]?.password_hash;
      if (!expectedHash || !await verifyPassword(expectedHash, oldPassword)) return null;
      return save(user, session, refresh, await hashPassword(newPassword), expectedHash, now);
    }
  };
}
