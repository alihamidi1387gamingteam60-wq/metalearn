import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMysqlChallengeStore } from '../dist/modules/auth/repositories/mysql-challenge-store.js';
import { consumeChallenge } from '../dist/modules/auth/support/challenge-lifecycle.js';
import { digestChallengeCode } from '../dist/modules/auth/support/challenge-code.js';

const key = Buffer.alloc(32, 9);
const now = new Date('2026-01-01T00:00:00.000Z');
const binding = { challengeId: 'challenge', userId: 'user', contactId: 'contact', purpose: 'phone_verification' };
function fixture() {
  const calls = [];
  const row = { id: binding.challengeId, user_id: binding.userId, contact_id: binding.contactId, purpose: binding.purpose,
    code_digest: Buffer.from(digestChallengeCode(key, binding, '123456')), expires_at: new Date(now.getTime() + 60_000),
    attempts_count: 0, max_attempts: 3, consumed_at: null };
  const connection = {
    async beginTransaction() { calls.push('begin'); },
    async execute(sql, params) { calls.push([sql, params]); return sql.startsWith('SELECT') ? [[row], []] : [{ affectedRows: 1 }, []]; },
    async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); }
  };
  const store = createMysqlChallengeStore({ async getConnection() { return connection; } });
  const run = (code, onSuccess = async tx => { assert.equal(tx.connection, connection); return 'ok'; }) => consumeChallenge({ store, key, ...binding, code, now, onSuccess });
  return { calls, run };
}
test('mysql store locks row and commits challenge and action in one transaction', async () => {
  const { calls, run } = fixture();
  assert.deepEqual(await run('123456'), { ok: true, value: 'ok' });
  assert.equal(calls[0], 'begin');
  assert.match(calls[1][0], /FOR UPDATE/);
  assert.deepEqual(calls[1][1], ['challenge']);
  assert.deepEqual(calls[2][1], [1, now, 'challenge']);
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('mysql store commits failed attempt and does not run the action', async () => {
  const { calls, run } = fixture();
  assert.deepEqual(await run('000000', async () => { throw new Error('unexpected'); }), { ok: false });
  assert.deepEqual(calls[2][1], [1, null, 'challenge']);
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('mysql store rolls back consumption if authorized action fails', async () => {
  const { calls, run } = fixture();
  await assert.rejects(run('123456', async () => { throw new Error('action failed'); }), /action failed/);
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
  assert.equal(calls.includes('commit'), false);
});
