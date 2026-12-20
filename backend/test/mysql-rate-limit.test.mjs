import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consumeRateLimit } from '../dist/modules/security/mysql-rate-limit.js';

function fixture(attempts) {
  const calls = [];
  const connection = { async beginTransaction() { calls.push('begin'); }, async execute(sql, args) { calls.push([sql, args]); return sql.startsWith('SELECT') ? [[{ attempts, expires_at: new Date() }], []] : [{ affectedRows: 1 }, []]; }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); } };
  return { calls, options: { pool: { async getConnection() { return connection; } }, key: Buffer.alloc(32, 3), scope: 'login-contact', identifier: 'person@example.test', max: 3, windowMs: 60000, now: new Date('2026-01-01Z') } };
}
test('rate limiter uses a keyed digest and commits atomic counter', async () => {
  const { calls, options } = fixture(3);
  assert.equal(await consumeRateLimit(options), true);
  assert.equal(calls[1][1][0].length, 32); assert.equal(calls.flat(3).includes(options.identifier), false);
  assert.match(calls[1][0], /ON DUPLICATE KEY UPDATE/); assert.match(calls[2][0], /FOR UPDATE/);
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('rate limiter rejects excess attempts and invalid configuration', async () => {
  const { options } = fixture(4);
  assert.equal(await consumeRateLimit(options), false);
  await assert.rejects(consumeRateLimit({ ...options, key: Buffer.alloc(4) }), /configuration/);
});
