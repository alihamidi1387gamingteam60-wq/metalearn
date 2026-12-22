import type { Pool, RowDataPacket } from 'mysql2/promise';

interface SessionRow extends RowDataPacket { id: string; user_agent: string | null; created_at: Date; last_seen_at: Date; expires_at: Date; }
export interface SessionManagement {
  list(user: string, current: string): Promise<Array<{ id: string; current: boolean; userAgent: string | null; createdAt: Date; lastRefreshAt: Date; expiresAt: Date }>>;
  revoke(user: string, current: string, target: string | null): Promise<'ok' | 'not_found' | 'current' | 'unauthorized'>;
}

/** Session records are scoped to the server-authenticated user, never to a submitted user id. */
export function createSessionManagement(pool: Pool): SessionManagement {
  return {
    async list(user, current) {
      const [rows] = await pool.execute<SessionRow[]>("SELECT id, user_agent, created_at, last_seen_at, expires_at FROM auth_sessions WHERE user_id = ? AND status = 'active' AND expires_at > ? ORDER BY last_seen_at DESC, id", [user, new Date()]);
      return rows.map(row => ({ id: row.id, current: row.id === current, userAgent: row.user_agent, createdAt: row.created_at, lastRefreshAt: row.last_seen_at, expiresAt: row.expires_at }));
    },
    async revoke(user, current, target) {
      if (target === current) return 'current';
      const now = new Date(), connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          // Lock in a stable order, and recheck the acting session inside the transaction.
          const [rows] = await connection.execute<SessionRow[]>("SELECT id FROM auth_sessions WHERE user_id = ? AND status = 'active' AND expires_at > ? ORDER BY id FOR UPDATE", [user, now]);
          if (!rows.some(row => row.id === current)) { await connection.rollback(); return 'unauthorized'; }
          if (target !== null && !rows.some(row => row.id === target)) { await connection.rollback(); return 'not_found'; }
          const ids = target === null ? rows.filter(row => row.id !== current).map(row => row.id) : [target];
          for (const id of ids) {
            await connection.execute('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE session_id = ?', [now, id]);
            await connection.execute("UPDATE auth_sessions SET status = 'revoked', revoked_at = COALESCE(revoked_at, ?) WHERE id = ? AND user_id = ? AND id <> ?", [now, id, user, current]);
          }
          await connection.commit(); return 'ok';
        } catch (error) { try { await connection.rollback(); } catch {} throw error; }
      } finally { connection.release(); }
    }
  };
}
