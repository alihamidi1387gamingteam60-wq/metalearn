import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import type { RowDataPacket } from 'mysql2/promise';
import { readMigrationDatabaseConfig } from '../config/env.js';

// Diagnostic only: connects to an existing database and never creates or changes anything.
// It prints metadata and row counts, not credentials or application records.
const config = readMigrationDatabaseConfig();
const tables = ['article_media', 'article_revision_media', 'article_revisions', 'articles'] as const;
const journal = JSON.parse(await readFile('./drizzle/meta/_journal.json', 'utf8')) as {entries:{tag:string;when:number}[]};
const connection = await mysql.createConnection({ ...config, timezone:'Z' });
try {
  const [versions] = await connection.query<RowDataPacket[]>('SELECT VERSION() AS version');
  console.log('Database server version:', versions[0]?.version);
  const [objects] = await connection.execute<RowDataPacket[]>(
    "SELECT TABLE_NAME AS name, TABLE_TYPE AS kind FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('__drizzle_migrations','article_media','article_revision_media','article_revisions','articles') ORDER BY TABLE_NAME", [config.database]
  );
  const objectMap = new Map(objects.map(row => [String(row.name), String(row.kind)]));
  console.log('Article objects:', tables.map(name => `${name}=${objectMap.get(name) ?? 'absent'}`).join(', '));
  if (objectMap.get('__drizzle_migrations') === 'BASE TABLE') {
    const [history] = await connection.query<RowDataPacket[]>('SELECT `created_at` FROM `__drizzle_migrations` ORDER BY `created_at`');
    const recorded = new Set(history.map(row => String(row.created_at)));
    console.log('Recorded local migrations:', journal.entries.filter(entry => recorded.has(String(entry.when))).map(entry => entry.tag).join(', ') || '(none matched)');
    console.log('Unmatched history entries:', [...recorded].filter(value => !journal.entries.some(entry => String(entry.when) === value)).length);
    console.log('Not recorded locally:', journal.entries.filter(entry => !recorded.has(String(entry.when))).map(entry => entry.tag).join(', ') || '(none)');
  } else console.log('Migration history table: absent or not a base table');
  for (const table of tables) {
    if (objectMap.get(table) !== 'BASE TABLE') continue;
    const [count] = await connection.query<RowDataPacket[]>(`SELECT COUNT(*) AS count FROM ${mysql.escapeId(table)}`);
    const [definition] = await connection.query<RowDataPacket[]>(`SHOW CREATE TABLE ${mysql.escapeId(table)}`);
    console.log(`\n--- ${table} ---\nRows: ${count[0]?.count}\n${definition[0]?.['Create Table']}`);
  }
  const [references] = await connection.execute<RowDataPacket[]>(
    "SELECT TABLE_NAME AS source_table, CONSTRAINT_NAME AS constraint_name, REFERENCED_TABLE_NAME AS target_table FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA = ? AND REFERENCED_TABLE_NAME IN ('article_media','article_revision_media','article_revisions','articles') GROUP BY TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME ORDER BY TABLE_NAME, CONSTRAINT_NAME", [config.database]
  );
  console.log('\nForeign keys referencing article objects:', JSON.stringify(references));
  const [triggers] = await connection.execute<RowDataPacket[]>(
    "SELECT TRIGGER_NAME AS name, EVENT_OBJECT_TABLE AS article_table FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = ? AND EVENT_OBJECT_TABLE IN ('article_media','article_revision_media','article_revisions','articles') ORDER BY TRIGGER_NAME", [config.database]
  );
  console.log('Triggers on article objects:', JSON.stringify(triggers));

  console.log('\nRead-only diagnostic complete. Do not retry migration or remove tables until the original failure and this report have been reviewed.');
} finally { await connection.end(); }
