import type { Pool } from 'mysql2/promise';
import type { NewSession } from './session-store.js';
export type SessionMetadataWriter = (session: NewSession, userAgent: string | undefined) => Promise<void>;
/** User-Agent is supplied by the browser and is only a display hint, never evidence of identity. */
export function createSessionMetadataWriter(pool: Pool): SessionMetadataWriter {
  return async (session, input) => {
    const agent = input?.replace(/[^\x20-\x7e]/g, '').slice(0, 255).trim();
    if (!agent) return;
    await pool.execute("UPDATE auth_sessions SET user_agent = COALESCE(user_agent, ?) WHERE id = ? AND user_id = ? AND status = 'active'", [agent, session.sessionId, session.userId]);
  };
}
