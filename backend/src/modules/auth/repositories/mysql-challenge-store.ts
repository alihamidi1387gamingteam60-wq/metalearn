import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ChallengePurpose } from '../support/challenge-code.js';
import type { ChallengeStore, ChallengeTransaction, LockedChallenge } from '../support/challenge-lifecycle.js';

interface ChallengeRow extends RowDataPacket {
  id: string;
  user_id: string;
  contact_id: string;
  purpose: ChallengePurpose;
  code_digest: Buffer;
  expires_at: Date;
  attempts_count: number;
  max_attempts: number;
  consumed_at: Date | null;
}

/** Connection belongs to the transaction. Do not commit, release or perform network IO in callbacks. */
export interface MysqlChallengeTransaction extends ChallengeTransaction {
  readonly connection: PoolConnection;
}

/** Each call acquires a connection and locks the challenge until commit/rollback. */
export function createMysqlChallengeStore(pool: Pool): ChallengeStore<MysqlChallengeTransaction> {
  return {
    async transaction<T>(work: (tx: MysqlChallengeTransaction) => Promise<T>): Promise<T> {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        try {
          const tx: MysqlChallengeTransaction = {
            connection,
            async lock(id): Promise<LockedChallenge | undefined> {
              const [rows] = await connection.execute<ChallengeRow[]>(
                'SELECT id, user_id, contact_id, purpose, code_digest, expires_at, attempts_count, max_attempts, consumed_at FROM auth_challenges WHERE id = ? FOR UPDATE', [id]
              );
              const row = rows[0];
              if (!row) return undefined;
              return { id: row.id, userId: row.user_id, contactId: row.contact_id, purpose: row.purpose,
                codeDigest: row.code_digest.toString('utf8'), expiresAt: row.expires_at,
                attemptsCount: row.attempts_count, maxAttempts: row.max_attempts, consumedAt: row.consumed_at };
            },
            async recordAttempt(id, attempts, consumedAt) {
              const [result] = await connection.execute<ResultSetHeader>(
                'UPDATE auth_challenges SET attempts_count = ?, consumed_at = ? WHERE id = ?', [attempts, consumedAt, id]
              );
              if (result.affectedRows !== 1) throw new Error('Challenge update failed.');
            }
          };
          const result = await work(tx);
          await connection.commit();
          return result;
        } catch (error) {
          try { await connection.rollback(); } catch { /* Preserve the original error. */ }
          throw error;
        }
      } finally {
        connection.release();
      }
    }
  };
}
