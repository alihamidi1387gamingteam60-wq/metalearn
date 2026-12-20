import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { consumeChallenge } from './challenge-lifecycle.js';
import { createMysqlChallengeStore } from './mysql-challenge-store.js';

interface ContactRow extends RowDataPacket { type: 'phone' | 'email'; account_status: 'pending' | 'active' | 'suspended' | 'deleted'; }

/** Only call with a server-authenticated restricted-registration or user context.
 * A valid phone challenge activates a pending user. No session is issued here. */
export async function verifyContact(options: {
  pool: Pool; key: Buffer; userId: string; contactId: string; challengeId: string;
  type: 'phone' | 'email'; code: string; now: Date;
}): Promise<boolean> {
  const { pool, key, userId, contactId, challengeId, type, code, now } = options;
  const result = await consumeChallenge({
    store: createMysqlChallengeStore(pool), key, userId, contactId, challengeId,
    purpose: type === 'phone' ? 'phone_verification' : 'email_verification', code, now,
    onSuccess: async ({ connection }) => {
      const [rows] = await connection.execute<ContactRow[]>(
        'SELECT c.type, u.account_status FROM user_contacts c JOIN users u ON u.id = c.user_id WHERE c.id = ? AND c.user_id = ? FOR UPDATE',
        [contactId, userId]
      );
      const contact = rows[0];
      if (!contact || contact.type !== type || !['pending', 'active'].includes(contact.account_status)) {
        throw new Error('Contact verification is not permitted.');
      }
      const [updated] = await connection.execute<ResultSetHeader>(
        'UPDATE user_contacts SET verified_at = COALESCE(verified_at, ?) WHERE id = ? AND user_id = ?',
        [now, contactId, userId]
      );
      if (updated.affectedRows !== 1) throw new Error('Contact verification failed.');
      if (type === 'phone' && contact.account_status === 'pending') {
        const [activated] = await connection.execute<ResultSetHeader>(
          "UPDATE users SET account_status = 'active' WHERE id = ? AND account_status = 'pending'", [userId]
        );
        if (activated.affectedRows !== 1) throw new Error('Account activation failed.');
      }
    }
  });
  return result.ok;
}
