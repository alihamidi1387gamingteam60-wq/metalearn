import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRetiredConsentTable, checkLegacyOwnerAssignments, checkLegacyAdminAssignments } from '../dist/database/migration-safety.js';

test('retired consent table migration refuses to silently discard existing records', async () => {
  let queries = 0;
  const db = count => ({ async query() { queries++; return [[{ count }], []]; } });
  await checkRetiredConsentTable(db(2), []);
  assert.equal(queries, 0);
  await checkRetiredConsentTable(db(0), ['user_consents']);
  await assert.rejects(checkRetiredConsentTable(db(2), ['user_consents']), /Migration blocked/);
  await assert.rejects(checkRetiredConsentTable(db(undefined), ['user_consents']), /Migration blocked/);
  await assert.rejects(checkRetiredConsentTable({ async query() { throw new Error('database unavailable'); } }, ['user_consents']), /database unavailable/);
});

 test('owner migration refuses to silently alter legacy assignments', async () => {
  const db = count => ({ async query() { return [[{ count }], []]; } });
  await checkLegacyOwnerAssignments(db(0), []);
  await checkLegacyOwnerAssignments(db(0), ['user_role_assignments']);
  await assert.rejects(checkLegacyOwnerAssignments(db(1), ['user_role_assignments']), /Migration blocked/);
  await assert.rejects(checkLegacyOwnerAssignments(db(undefined), ['user_role_assignments']), /Migration blocked/);
});


test('legacy admin assignments require review before introducing managed grants', async () => {
  let calls = 0; const db = count => ({ async query() { calls++; return [[{ count }], []]; } });
  await checkLegacyAdminAssignments(db(1), []);
  await checkLegacyAdminAssignments(db(1), ['user_role_assignments', 'admin_access']);
  assert.equal(calls, 0);
  await checkLegacyAdminAssignments(db(0), ['user_role_assignments']);
  await assert.rejects(checkLegacyAdminAssignments(db(1), ['user_role_assignments']), /Migration blocked/);
  await assert.rejects(checkLegacyAdminAssignments(db(undefined), ['user_role_assignments']), /Migration blocked/);
});

test('article migration guard refuses partial objects without matching journal entry', async () => {
  const { checkPartialArticleMigration } = await import('../dist/database/migration-safety.js');
  const when=1798546937592; let calls=0;
  const db=history=>({async query(query){calls++;assert.match(query,/^SELECT `created_at`/);return [history.map(created_at=>({created_at})),[]]}});
  await checkPartialArticleMigration(db([]), [], when); assert.equal(calls,0);
  await assert.rejects(checkPartialArticleMigration(db([]),['article_media'],when),/history is absent/);
  await assert.rejects(checkPartialArticleMigration(db([1798452201441]),['__drizzle_migrations','article_media'],when),/0025 is not recorded/);
  await assert.rejects(checkPartialArticleMigration(db([1799999999999]),['__drizzle_migrations','articles'],when),/0025 is not recorded/);
  await checkPartialArticleMigration(db([String(when)]),['__drizzle_migrations','article_media','articles'],when);
  await assert.rejects(checkPartialArticleMigration(db([]),['__drizzle_migrations','articles'],NaN),/invalid article migration/);
  await assert.rejects(checkPartialArticleMigration({async query(){throw new Error('cannot read history')}},['__drizzle_migrations','articles'],when),/cannot read history/);
});

test('article diagnosis script is read-only and does not create a database', async () => {
  const {readFile}=await import('node:fs/promises');
  const source=await readFile(new URL('../src/database/diagnose-articles.ts',import.meta.url),'utf8');
  assert.doesNotMatch(source,/ensureDatabase|\b(DROP|ALTER|INSERT|DELETE|UPDATE|CREATE DATABASE)\b/i);
  assert.match(source,/SHOW CREATE TABLE/);
  assert.match(source,/COUNT\(\*\)/);
  assert.match(source,/REFERENCED_TABLE_NAME/);
});


test('corrected article migration rejects different recorded history, including old migration hashes', async () => {
  const {checkArticleMigrationHash}=await import('../dist/database/migration-safety.js');
  const {createHash}=await import('node:crypto');
  const sql='first\nsecond\n', hash=value=>createHash('sha256').update(value).digest('hex');
  const db=rows=>({async query(query,params){assert.match(query,/SELECT `hash`/);assert.deepEqual(params,[123]);return [rows,[]]}});
  await checkArticleMigrationHash(db([]),[],123,sql);
  await checkArticleMigrationHash(db([]),['__drizzle_migrations'],123,sql);
  await checkArticleMigrationHash(db([{hash:hash(sql)}]),['__drizzle_migrations'],123,sql);
  await checkArticleMigrationHash(db([{hash:hash(sql.replace(/\n/g,'\r\n'))}]),['__drizzle_migrations'],123,sql);
  await assert.rejects(checkArticleMigrationHash(db([{hash:'old'}]),['__drizzle_migrations'],123,sql),/0025 differs/);
  await assert.rejects(checkArticleMigrationHash(db([{hash:hash(sql)},{hash:hash(sql)}]),['__drizzle_migrations'],123,sql),/0025 differs/);
});
