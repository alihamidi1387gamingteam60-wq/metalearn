import type { Pool, ResultSetHeader } from 'mysql2/promise';

export interface ProfileWriter {
  updateName(userId: string, sessionId: string, name: string): Promise<boolean>;
  updateProfile(
    userId: string,
    sessionId: string,
    changes: { displayName?: string; avatarId?: number }
  ): Promise<boolean>;
  updateAvatar(userId: string, sessionId: string, avatarId: number): Promise<boolean>;
}
export function createProfileWriter(pool: Pool): ProfileWriter {
  return {
    async updateProfile(userId, sessionId, changes) {
      const fields: string[] = [];
      const values: (string | number)[] = [];
      if (changes.displayName !== undefined) {
        fields.push('u.display_name=?');
        values.push(changes.displayName);
      }
      if (changes.avatarId !== undefined) {
        fields.push('u.avatar_id=?', 'u.avatar_photo_key=NULL');
        values.push(changes.avatarId);
      }
      if (!fields.length) return false;
      const [result] = await pool.execute<ResultSetHeader>(
        `UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET ${fields.join(', ')} WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'`,
        [...values, userId, sessionId]
      );
      return result.affectedRows === 1;
    },
    async updateAvatar(userId, sessionId, avatarId) {
      const [result] = await pool.execute<ResultSetHeader>(
        "UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET u.avatar_id=?, u.avatar_photo_key=NULL WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'",
        [avatarId, userId, sessionId]
      );
      return result.affectedRows === 1;
    },
    async updateName(userId, sessionId, name) {
      // Recheck the server-side session and active account at the write, never accept a target id from the client.
      const [result] = await pool.execute<ResultSetHeader>(
        "UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET u.display_name=? WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'",
        [name, userId, sessionId]
      );
      return result.affectedRows === 1;
    }
  };
}
