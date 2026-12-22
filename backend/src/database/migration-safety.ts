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

/** Migration 0009 changes the authority for ownership; never silently discard legacy roles. */
export async function checkLegacyOwnerAssignments(connection: Pick<Connection, 'query'>, tableNames: readonly string[]): Promise<void> {
  if (!tableNames.includes('user_role_assignments')) return;
  const [rows] = await connection.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM user_role_assignments WHERE role_id = 'owner'");
  const count = Number(rows[0]?.count);
  if (!Number.isSafeInteger(count) || count !== 0) throw new Error('Migration blocked: legacy owner role assignments exist or could not be checked. Back up and review before migrating.');
}

/** Do not silently leave pre-existing admin role assignments outside the new grant model. */
export async function checkLegacyAdminAssignments(connection: Pick<Connection, 'query'>, tableNames: readonly string[]): Promise<void> {
  if (!tableNames.includes('user_role_assignments') || tableNames.includes('admin_access')) return;
  const [rows] = await connection.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM user_role_assignments WHERE role_id = 'admin'");
  const count = Number(rows[0]?.count);
  if (!Number.isSafeInteger(count) || count !== 0) throw new Error('Migration blocked: existing admin assignments require an explicit reviewed access migration. Back up and inspect before migrating.');
}
