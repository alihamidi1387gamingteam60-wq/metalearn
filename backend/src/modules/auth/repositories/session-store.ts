import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DEFAULT_TOKEN_LIFETIMES, type TokenLifetimes } from '../../../config/token-lifetimes.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
interface UserRow extends RowDataPacket { account_status: string; }
interface PasswordProofRow extends RowDataPacket { password_hash: string; }
interface TokenRow extends RowDataPacket {
  id: string; session_id: string; family_id: string; user_id: string;
  consumed_at: Date | null; revoked_at: Date | null; token_expires_at: Date;
  session_status: string; session_expires_at: Date; session_last_seen_at: Date; account_status: string;
}
export class AccountSuspendedError extends Error { constructor() { super('Account suspended.'); this.name = 'AccountSuspendedError'; } }
export interface NewSession { token: string; sessionId: string; userId: string; expiresAt: Date; }

function tokenHash(token: string): Buffer { return createHash('sha256').update(token, 'ascii').digest(); }
function newToken(): string { return randomBytes(32).toString('base64url'); }
async function transaction<T>(pool: Pool, work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    try { const value = await work(connection); await connection.commit(); return value; }
    catch (error) { try { await connection.rollback(); } catch { /* Preserve original error. */ } throw error; }
  } finally { connection.release(); }
}
async function lockToken(connection: PoolConnection, token: string): Promise<TokenRow | undefined> {
  const [rows] = await connection.execute<TokenRow[]>(
    'SELECT r.id, r.session_id, r.family_id, s.user_id, r.consumed_at, r.revoked_at, r.expires_at AS token_expires_at, s.status AS session_status, s.expires_at AS session_expires_at, s.last_seen_at AS session_last_seen_at, u.account_status FROM refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id JOIN users u ON u.id = s.user_id WHERE r.token_hash = ? FOR UPDATE',
    [tokenHash(token)]
  );
  return rows[0];
}
async function revokeFamily(connection: PoolConnection, row: TokenRow, now: Date): Promise<void> {
  await connection.execute('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE family_id = ?', [now, row.family_id]);
  await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE id = ?", [now, row.session_id]);
}

/** Only call after verifying credentials. Lock and re-check the account inside the transaction. */
export async function issueSession(pool: Pool, userId: string, now: Date, proof: { contactId: string; passwordHash: string }, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<NewSession> {
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid session time.');
  const token = newToken(), sessionId = randomUUID(), tokenId = randomUUID(), familyId = randomUUID();
  const expiresAt = new Date(now.getTime() + lifetimes.sessionSeconds * 1000);
  return transaction(pool, async connection => {
    const [rows] = await connection.execute<UserRow[]>('SELECT account_status FROM users WHERE id = ? FOR UPDATE', [userId]);
    if (rows[0]?.account_status === 'suspended') throw new AccountSuspendedError();
    if (rows[0]?.account_status !== 'active') throw new Error('Account is not active.');
    // Recheck the exact password hash and verified contact under lock, so a concurrent
    // password reset or contact revocation cannot turn stale verification into a session.
    const [credentials] = await connection.execute<PasswordProofRow[]>(
      'SELECT p.password_hash FROM password_credentials p JOIN user_contacts c ON c.user_id = p.user_id WHERE p.user_id = ? AND c.id = ? AND c.verified_at IS NOT NULL FOR UPDATE', [userId, proof.contactId]
    );
    if (!credentials[0] || credentials[0].password_hash !== proof.passwordHash) throw new Error('Credential changed.');
    await connection.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at, created_at) VALUES (?, ?, 'active', ?, ?, ?)", [sessionId, userId, now, expiresAt, now]);
    await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [tokenId, sessionId, familyId, tokenHash(token), expiresAt]);
    return { token, sessionId, userId, expiresAt };
  });
}

/** Rotates once. Reuse of a consumed token revokes its complete family and session.
 * Callers must serialize refreshes from a browser; concurrent refresh is treated as reuse. */
export async function rotateSession(pool: Pool, token: string, now: Date, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<NewSession | null> {
  if (!TOKEN_PATTERN.test(token) || !Number.isFinite(now.getTime())) return null;
  return transaction(pool, async connection => {
    const row = await lockToken(connection, token);
    if (!row) return null;
    if (row.consumed_at) { await revokeFamily(connection, row, now); return null; }
    if (row.session_last_seen_at.getTime() + lifetimes.refreshIdleSeconds * 1000 <= now.getTime()) { await revokeFamily(connection, row, now); return null; }
    if (row.revoked_at || row.session_status !== 'active' || row.account_status !== 'active' ||
        row.token_expires_at.getTime() <= now.getTime() || row.session_expires_at.getTime() <= now.getTime()) return null;
    const replacement = newToken(), replacementId = randomUUID();
    const [updated] = await connection.execute<ResultSetHeader>('UPDATE refresh_tokens SET consumed_at = ?, replaced_by_id = ? WHERE id = ? AND consumed_at IS NULL AND revoked_at IS NULL', [now, replacementId, row.id]);
    if (updated.affectedRows !== 1) throw new Error('Session rotation failed.');
    await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [replacementId, row.session_id, row.family_id, tokenHash(replacement), row.session_expires_at]);
    await connection.execute('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?', [now, row.session_id]);
    return { token: replacement, userId: row.user_id, sessionId: row.session_id, expiresAt: row.session_expires_at };
  });
}

export async function revokeSession(pool: Pool, token: string, now: Date): Promise<void> {
  if (!TOKEN_PATTERN.test(token) || !Number.isFinite(now.getTime())) return;
  await transaction(pool, async connection => { const row = await lockToken(connection, token); if (row) await revokeFamily(connection, row, now); });
}

interface SessionUserRow extends RowDataPacket { created_at: string; id: string; display_name: string; avatar_id: number | null; avatar_photo_key: string | null; email: string | null; phone: string | null; email_verified: number | null; phone_verified: number | null; }
/** A session is valid only while its current opaque token and account remain active. */
const userProfileColumns = "SELECT u.id, u.display_name, u.avatar_id, u.avatar_photo_key, DATE_FORMAT(u.created_at, '%Y-%m-%dT%H:%i:%s.%f') AS created_at, (SELECT c.value FROM user_contacts c WHERE c.user_id = u.id AND c.type = 'email' ORDER BY c.is_primary DESC, c.created_at, c.id LIMIT 1) AS email, (SELECT c.value FROM user_contacts c WHERE c.user_id = u.id AND c.type = 'phone' ORDER BY c.is_primary DESC, c.created_at, c.id LIMIT 1) AS phone, (SELECT c.verified_at IS NOT NULL FROM user_contacts c WHERE c.user_id = u.id AND c.type = 'email' ORDER BY c.is_primary DESC, c.created_at, c.id LIMIT 1) AS email_verified, (SELECT c.verified_at IS NOT NULL FROM user_contacts c WHERE c.user_id = u.id AND c.type = 'phone' ORDER BY c.is_primary DESC, c.created_at, c.id LIMIT 1) AS phone_verified";
type SessionProfile = { createdAt: string; id: string; displayName: string; avatarId: number | null; avatarPhotoKey: string | null; email: string | null; phone: string | null; emailVerified: boolean; phoneVerified: boolean };
function profileFromRow(row: SessionUserRow | undefined): SessionProfile | null {
  return row ? { createdAt: row.created_at, id: row.id, displayName: row.display_name, avatarId: row.avatar_id ?? null, avatarPhotoKey: row.avatar_photo_key ?? null, email: row.email ?? null, phone: row.phone ?? null, emailVerified: Boolean(row.email_verified), phoneVerified: Boolean(row.phone_verified) } : null;
}
export async function readSession(pool: Pool, token: string, now: Date): Promise<SessionProfile | null> {
  if (!TOKEN_PATTERN.test(token) || !Number.isFinite(now.getTime())) return null;
  const [rows] = await pool.execute<SessionUserRow[]>(
    `${userProfileColumns} FROM refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id JOIN users u ON u.id = s.user_id WHERE r.token_hash = ? AND r.consumed_at IS NULL AND r.revoked_at IS NULL AND r.expires_at > ? AND s.status = 'active' AND s.expires_at > ? AND u.account_status = 'active' LIMIT 1`,
    [tokenHash(token), now, now]
  );
  return profileFromRow(rows[0]);
}
/** Each access request checks that the server-side session and account remain active. */
export async function readAccessSession(pool: Pool, sessionId: string, userId: string, now: Date): Promise<SessionProfile | null> {
  const [rows] = await pool.execute<SessionUserRow[]>(
    `${userProfileColumns} FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND u.id = ? AND s.status = 'active' AND s.expires_at > ? AND u.account_status = 'active' LIMIT 1`,
    [sessionId, userId, now]
  );
  return profileFromRow(rows[0]);
}

/** Revoke every session only when the supplied current token is still valid. */
export async function revokeAllSessions(pool: Pool, token: string, now: Date): Promise<void> {
  if (!TOKEN_PATTERN.test(token) || !Number.isFinite(now.getTime())) return;
  await transaction(pool, async connection => {
    const row = await lockToken(connection, token);
    if (!row || row.consumed_at || row.revoked_at || row.session_status !== 'active' || row.account_status !== 'active' ||
        row.token_expires_at.getTime() <= now.getTime() || row.session_expires_at.getTime() <= now.getTime()) return;
    await connection.execute('UPDATE refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id SET r.revoked_at = COALESCE(r.revoked_at, ?) WHERE s.user_id = ?', [now, row.user_id]);
    await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?", [now, row.user_id]);
  });
}

/** Issue a Google session within the caller's transaction. */
export async function issueGoogleSessionInTransaction(connection: PoolConnection, userId: string, subject: string, now: Date, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES, onStage?: (stage: 'identity_check' | 'session_insert' | 'refresh_insert') => void): Promise<NewSession> {
  if (!subject || Buffer.byteLength(subject) > 255 || !Number.isFinite(now.getTime())) throw new Error('Invalid external identity.');
  const token = newToken(), sessionId = randomUUID(), tokenId = randomUUID(), familyId = randomUUID();
  const expiresAt = new Date(now.getTime() + lifetimes.sessionSeconds * 1000);
  onStage?.('identity_check');
  const [rows] = await connection.execute<UserRow[]>("SELECT u.account_status FROM users u JOIN external_identities e ON e.user_id = u.id WHERE u.id = ? AND e.provider = 'google' AND e.provider_subject = ? FOR UPDATE", [userId, Buffer.from(subject)]);
  if (rows[0]?.account_status === 'suspended') throw new AccountSuspendedError();
  if (rows[0]?.account_status !== 'active') throw new Error('External account is not active.');
  onStage?.('session_insert');
  await connection.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at, created_at) VALUES (?, ?, 'active', ?, ?, ?)", [sessionId, userId, now, expiresAt, now]);
  onStage?.('refresh_insert');
  await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [tokenId, sessionId, familyId, tokenHash(token), expiresAt]);
  return { token, sessionId, userId, expiresAt };
}

export async function issueGoogleSession(pool: Pool, userId: string, subject: string, now: Date, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<NewSession> {
  return transaction(pool, connection => issueGoogleSessionInTransaction(connection, userId, subject, now, lifetimes));
}

/** Issue a verified-phone session on the caller's transaction, so activation and session issuance commit together. */
export async function issueVerifiedPhoneSessionInTransaction(connection: PoolConnection, userId: string, contactId: string, now: Date, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<NewSession> {
  const token = newToken(), sessionId = randomUUID(), tokenId = randomUUID(), familyId = randomUUID();
  const expiresAt = new Date(now.getTime() + lifetimes.sessionSeconds * 1000);
  const [rows] = await connection.execute<UserRow[]>("SELECT u.account_status FROM users u JOIN user_contacts c ON c.user_id = u.id WHERE u.id = ? AND c.id = ? AND c.type = 'phone' AND c.verified_at IS NOT NULL FOR UPDATE", [userId, contactId]);
  if (rows[0]?.account_status !== 'active') throw new Error('Verified account is not active.');
  await connection.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at, created_at) VALUES (?, ?, 'active', ?, ?, ?)", [sessionId, userId, now, expiresAt, now]);
  await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [tokenId, sessionId, familyId, tokenHash(token), expiresAt]);
  return { token, sessionId, userId, expiresAt };
}

export async function issueVerifiedPhoneSession(pool: Pool, userId: string, contactId: string, now: Date, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): Promise<NewSession> {
  return transaction(pool, connection => issueVerifiedPhoneSessionInTransaction(connection, userId, contactId, now, lifetimes));
}
