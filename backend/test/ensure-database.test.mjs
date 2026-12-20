import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureDatabase } from '../dist/database/ensure-database.js';
function fixture(exists) {
  const calls = [];
  const connection = {
    async execute(sql, values) { calls.push([sql, values]); return [exists ? [{ SCHEMA_NAME: 'app' }] : [], []]; },
    async query(sql) { calls.push([sql]); return [[], []]; }
  };
  return { connection, calls };
}
test('creates the configured database only when missing, then selects it', async () => {
  const { calls, connection } = fixture(false);
  await ensureDatabase(connection, 'metalearnAcademy');
  assert.match(calls[1][0], /^CREATE DATABASE IF NOT EXISTS `metalearnAcademy`/);
  assert.equal(calls[2][0], 'USE `metalearnAcademy`');
});
test('does not create or alter an existing database', async () => {
  const { calls, connection } = fixture(true);
  await ensureDatabase(connection, 'metalearnAcademy');
  assert.equal(calls.length, 2); assert.equal(calls[1][0], 'USE `metalearnAcademy`');
});
test('rejects invalid database names before executing SQL', async () => {
  const { calls, connection } = fixture(false);
  await assert.rejects(ensureDatabase(connection, 'bad`; DROP DATABASE db; --'), /Invalid database name/);
  assert.equal(calls.length, 0);
});
