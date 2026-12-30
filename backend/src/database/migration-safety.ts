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

/** A failed MariaDB DDL migration can leave objects behind without a journal entry.
 * Never assume those objects are empty or compatible, and never drop or adopt them here. */
export async function checkPartialArticleMigration(connection: Pick<Connection, 'query'>, tableNames: readonly string[], migrationTimestamp: number): Promise<void> {
  const articleObjects = ['articles', 'article_revisions', 'article_media', 'article_revision_media'].filter(name => tableNames.includes(name));
  if (articleObjects.length === 0) return;
  if (!Number.isSafeInteger(migrationTimestamp) || migrationTimestamp <= 0) throw new Error('Migration blocked: invalid article migration journal timestamp.');
  if (!tableNames.includes('__drizzle_migrations')) throw new Error('Migration blocked: article tables exist but migration history is absent. Run npm run db:diagnose-articles and inspect before retrying.');
  const [rows] = await connection.query<RowDataPacket[]>('SELECT `created_at` FROM `__drizzle_migrations`');
  const recorded = rows.some(row => String(row.created_at) === String(migrationTimestamp));
  if (!recorded) throw new Error(`Migration blocked: article objects exist (${articleObjects.join(', ')}) but migration 0025 is not recorded. Run npm run db:diagnose-articles and inspect before retrying; no tables were changed.`);
}

/** 0025 was corrected before completion on the reported database. Refuse to silently
 * treat a different applied 0025 as equivalent; CRLF/LF checkouts produce different hashes. */
export async function checkArticleMigrationHash(connection: Pick<Connection, 'query'>, tableNames: readonly string[], migrationTimestamp: number, localSql: string): Promise<void> {
  if (!tableNames.includes('__drizzle_migrations')) return;
  const [rows] = await connection.query<RowDataPacket[]>('SELECT `hash` FROM `__drizzle_migrations` WHERE `created_at` = ?', [migrationTimestamp]);
  if (rows.length === 0) return;
  const { createHash } = await import('node:crypto');
  const lf = localSql.replace(/\r\n/g, '\n');
  const hashes = [lf, lf.replace(/\n/g, '\r\n')].map(value => createHash('sha256').update(value).digest('hex'));
  if (rows.length !== 1 || !hashes.includes(String(rows[0]?.hash))) {
    throw new Error('Migration blocked: recorded 0025 differs from the corrected local migration. Back up and review this database; do not edit migration history manually.');
  }
}

/** A failed 0028 can create the outbox table without recording its migration. */
export async function checkPartialArticleDeletionMigration(connection: Pick<Connection, 'query'>, tableNames: readonly string[], migrationTimestamp: number): Promise<void> {
  if (!tableNames.includes('article_deletion_jobs')) return;
  if (!Number.isSafeInteger(migrationTimestamp) || migrationTimestamp <= 0 || !tableNames.includes('__drizzle_migrations')) throw new Error('Migration blocked: article deletion outbox exists without valid migration history. Back up and inspect before retrying.');
  const [rows] = await connection.query<RowDataPacket[]>('SELECT `created_at` FROM `__drizzle_migrations`');
  if (!rows.some(row => String(row.created_at) === String(migrationTimestamp))) throw new Error('Migration blocked: article deletion outbox exists but migration 0028 is not recorded. Back up and inspect before retrying.');
}
