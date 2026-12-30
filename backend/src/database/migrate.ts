import 'dotenv/config';
import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { readFile } from 'node:fs/promises';
import { readMigrationDatabaseConfig } from '../config/env.js';
import { ensureDatabase } from './ensure-database.js';
import { checkRetiredConsentTable, checkLegacyOwnerAssignments, checkLegacyAdminAssignments, checkPartialArticleMigration, checkArticleMigrationHash, checkPartialArticleDeletionMigration } from './migration-safety.js';

// Drizzle Kit rejects empty passwords; mysql2 and the ORM migrator support them.
// DDL on MariaDB may partially commit. Always back up and inspect failures before retrying.
const config = readMigrationDatabaseConfig();
const { database, ...credentials } = config;
const connection = await mysql.createConnection({ ...credentials, timezone: 'Z' });
try {
  await ensureDatabase(connection, database);
  const [rows] = await connection.execute<mysql.RowDataPacket[]>(
    'SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [config.database]
  );
  const names = rows.map(row => String(row.name));
  if (names.length > 0 && !names.includes('__drizzle_migrations')) {
    throw new Error('Database has existing tables but no migration history. Stop and inspect before migrating.');
  }
  if (names.includes('__drizzle_migrations') && names.length > 1) {
    const [history] = await connection.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count FROM `__drizzle_migrations`');
    if (Number(history[0]?.count) === 0) throw new Error('Existing tables with empty migration history may indicate a partial migration. Stop and inspect.');
  }
  const journal = JSON.parse(await readFile('./drizzle/meta/_journal.json', 'utf8')) as {entries: {tag:string;when:number}[]};
  const articleMigration = journal.entries.find(entry => entry.tag === '0025_gifted_the_liberteens');
  if (!articleMigration) throw new Error('Migration blocked: article migration is missing from the local journal.');
  await checkPartialArticleMigration(connection, names, articleMigration.when);
  const deletionMigration = journal.entries.find(entry => entry.tag === '0028_blushing_switch');
  if (!deletionMigration) throw new Error('Migration blocked: article deletion migration is missing from the local journal.');
  await checkPartialArticleDeletionMigration(connection, names, deletionMigration.when);
  const articleSql = await readFile('./drizzle/0025_gifted_the_liberteens.sql', 'utf8');
  await checkArticleMigrationHash(connection, names, articleMigration.when, articleSql);
  // Stop all writers and back up first; DDL is not transactional on MariaDB.
  await checkRetiredConsentTable(connection, names);
  await checkLegacyOwnerAssignments(connection, names);
  await checkLegacyAdminAssignments(connection, names);
  await migrate(drizzle(connection), { migrationsFolder: './drizzle' });
  console.log('Database migrations completed.');
} finally { await connection.end(); }
