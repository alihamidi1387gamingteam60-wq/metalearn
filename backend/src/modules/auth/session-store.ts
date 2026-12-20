import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
interface UserRow extends RowDataPacket { account_status: string; }
interface TokenRow extends RowDataPacket {
  id: string; session_id: string; family_id: string; user_id: string;
  consumed_at: Date | null; revoked_at: Date | null; token_expires_at: Date;
  session_status: string; session_expires_at: Date; account_status: string;
}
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
    'SELECT r.id, r.session_id, r.family_id, s.user_id, r.consumed_at, r.revoked_at, r.expires_at AS token_expires_at, s.status AS session_status, s.expires_at AS session_expires_at, u.account_status FROM refresh_tokens r JOIN auth_sessions s ON s.id = r.session_id JOIN users u ON u.id = s.user_id WHERE r.token_hash = ? FOR UPDATE',
    [tokenHash(token)]
  );
  return rows[0];
}
async function revokeFamily(connection: PoolConnection, row: TokenRow, now: Date): Promise<void> {
  await connection.execute('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE family_id = ?', [now, row.family_id]);
  await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE id = ?", [now, row.session_id]);
}

/** Only call after verifying credentials. Lock and re-check the account inside the transaction. */
export async function issueSession(pool: Pool, userId: string, now: Date): Promise<NewSession> {
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid session time.');
  const token = newToken(), sessionId = randomUUID(), tokenId = randomUUID(), familyId = randomUUID();
  const expiresAt = new Date(now.getTime() + TTL_MS);
  return transaction(pool, async connection => {
    const [rows] = await connection.execute<UserRow[]>('SELECT account_status FROM users WHERE id = ? FOR UPDATE', [userId]);
    if (rows[0]?.account_status !== 'active') throw new Error('Account is not active.');
    await connection.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at) VALUES (?, ?, 'active', ?, ?)", [sessionId, userId, now, expiresAt]);
    await connection.execute('INSERT INTO refresh_tokens (id, session_id, family_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)', [tokenId, sessionId, familyId, tokenHash(token), expiresAt]);
    return { token, sessionId, userId, expiresAt };
  });
}

/** Rotates once. Reuse of a consumed token revokes its complete family and session.
 * Callers must serialize refreshes from a browser; concurrent refresh is treated as reuse. */
export async function rotateSession(pool: Pool, token: string, now: Date): Promise<NewSession | null> {
  if (!TOKEN_PATTERN.test(token) || !Number.isFinite(now.getTime())) return null;
  return transaction(pool, async connection => {
    const row = await lockToken(connection, token);
    if (!row) return null;
    if (row.consumed_at) { await revokeFamily(connection, row, now); return null; }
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
