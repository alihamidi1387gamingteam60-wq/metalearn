import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { consumeChallenge } from '../support/challenge-lifecycle.js';
import { createMysqlChallengeStore } from '../repositories/mysql-challenge-store.js';

interface FlowRow extends RowDataPacket { user_id: string; contact_id: string; challenge_id: string; }
interface ContactRow extends RowDataPacket { type: 'phone' | 'email'; account_status: 'pending' | 'active' | 'suspended' | 'deleted'; }

/** Only call with a server-authenticated restricted-registration or user context.
 * A valid phone challenge activates a pending user. No session is issued here. */
export async function verifyContact(options: {
  pool: Pool; key: Buffer; userId: string; contactId: string; challengeId: string;
  type: 'phone' | 'email'; code: string; now: Date; flowTokenHash?: Buffer; acceptFixedPhoneCode?: boolean; onVerified?: (connection: PoolConnection) => Promise<void>;
}): Promise<boolean> {
  const { pool, key, userId, contactId, challengeId, type, code, now, flowTokenHash } = options;
  const result = await consumeChallenge({
    store: createMysqlChallengeStore(pool), key, userId, contactId, challengeId,
    purpose: type === 'phone' ? 'phone_verification' : 'email_verification', code, now,
    acceptFixedPhoneCode: type === 'phone' && options.acceptFixedPhoneCode === true,
    onSuccess: async ({ connection }) => {
      if (flowTokenHash) {
        const [flows] = await connection.execute<FlowRow[]>(
          'SELECT user_id, contact_id, challenge_id FROM registration_flows WHERE token_hash = ? AND expires_at > ? AND consumed_at IS NULL FOR UPDATE', [flowTokenHash, now]
        );
        if (!flows[0] || flows[0].user_id !== userId || flows[0].contact_id !== contactId || flows[0].challenge_id !== challengeId || type !== 'phone') throw new Error('Registration flow is unavailable.');
      }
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
      if (flowTokenHash) await connection.execute('UPDATE registration_flows SET consumed_at = ? WHERE token_hash = ?', [now, flowTokenHash]);
      if (type === 'phone' && contact.account_status === 'pending') {
        const [activated] = await connection.execute<ResultSetHeader>(
          "UPDATE users SET account_status = 'active' WHERE id = ? AND account_status = 'pending'", [userId]
        );
        if (activated.affectedRows !== 1) throw new Error('Account activation failed.');
      }
      if (options.onVerified) await options.onVerified(connection);
    }
  });
  return result.ok;
}
