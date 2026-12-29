import { createHmac } from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
interface Counter extends RowDataPacket { attempts: number; expires_at: Date; }
export type RateLimitScope = 'article-create-user' | 'podcast-comment-pin' | 'podcast-comment-user' | 'podcast-upload-user' | 'podcast-create-user' | 'podcast-edit-user' | 'password-change-ip' | 'password-change-user' | 'avatar-upload-user' | 'register-ip' | 'register-contact' | 'login-ip' | 'login-contact' | 'recovery-ip' | 'recovery-contact' | 'verify-ip' | 'verify-contact' | 'resend-flow' | 'email-send-ip' | 'email-send-user' | 'email-verify-ip' | 'email-verify-user' | 'recovery-verify-ip' | 'recovery-verify-flow' | 'recovery-reset-ip' | 'recovery-reset-grant' | 'google-ip' | 'email-add-ip' | 'email-add-user' | 'email-add-contact' | 'owner-email-send' | 'owner-email-verify' | 'owner-password';

/** Shared fixed-window limiter. Do not expose contact-specific outcomes to public callers. */
type RateLimitOptions={ pool: Pool; key: Buffer; scope: RateLimitScope; identifier: string; max: number; windowMs: number; now: Date };
export async function consumeRateLimitDetailed(options:RateLimitOptions):Promise<{allowed:boolean;retryAfterSeconds:number}> {
  const { pool, key, scope, identifier, max, windowMs, now } = options;
  if (key.length < 32 || !identifier || Buffer.byteLength(identifier) > 512 || !Number.isSafeInteger(max) || max < 1 ||
      !Number.isSafeInteger(windowMs) || windowMs < 1000 || windowMs > 86400000 || !Number.isFinite(now.getTime())) throw new Error('Invalid rate limiter configuration.');
  const hash = createHmac('sha256', key).update(JSON.stringify(['metalearn-rate-v1', scope, identifier])).digest();
  const expiry = new Date(now.getTime() + windowMs);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    try {
      await connection.execute('INSERT INTO auth_rate_limits (key_hash, attempts, expires_at) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE attempts = IF(expires_at <= ?, 1, LEAST(attempts + 1, 2147483647)), expires_at = IF(expires_at <= ?, ?, expires_at)', [hash, expiry, now, now, expiry]);
      const [rows] = await connection.execute<Counter[]>('SELECT attempts, expires_at FROM auth_rate_limits WHERE key_hash = ? FOR UPDATE', [hash]);
      if (!rows[0]) throw new Error('Rate limit update failed.');
      await connection.commit();
      const allowed=rows[0].attempts <= max;
      const expiryTime=rows[0].expires_at instanceof Date?rows[0].expires_at.getTime():NaN;
      const retryAfterSeconds=allowed?0:Number.isFinite(expiryTime)?Math.max(1,Math.min(Math.ceil(windowMs/1000),Math.ceil((expiryTime-now.getTime())/1000))):Math.ceil(windowMs/1000);
      return {allowed,retryAfterSeconds};
    } catch (error) { try { await connection.rollback(); } catch { /* Preserve original failure. */ } throw error; }
  } finally { connection.release(); }
}

/** Compatibility wrapper for callers that must not disclose account-specific outcomes. */
export async function consumeRateLimit(options:RateLimitOptions):Promise<boolean> {return (await consumeRateLimitDetailed(options)).allowed}
