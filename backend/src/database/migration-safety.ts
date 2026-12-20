import type { Connection, RowDataPacket } from 'mysql2/promise';

/** Do not silently discard historical acknowledgements when applying migration 0007. */
export async function checkRetiredConsentTable(connection: Pick<Connection, 'query'>, tableNames: readonly string[]): Promise<void> {
  if (!tableNames.includes('user_consents')) return;
  const [rows] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) AS count FROM `user_consents`');
  const count = Number(rows[0]?.count);
  if (!Number.isSafeInteger(count) || count !== 0) {
    throw new Error('Migration blocked: user_consents contains records or could not be checked. Back up and review the data before deciding how to migrate.');
  }
}
