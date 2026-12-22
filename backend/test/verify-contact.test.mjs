import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyContact } from '../dist/modules/auth/services/verify-contact.js';
import { digestChallengeCode } from '../dist/modules/auth/support/challenge-code.js';

const key = Buffer.alloc(32, 5), now = new Date('2026-01-01T00:00:00Z');
function setup(type = 'phone', status = 'pending') {
  const params = { key, userId: 'u', contactId: 'c', challengeId: 'x', type, code: '123456', now };
  const purpose = type === 'phone' ? 'phone_verification' : 'email_verification';
  const challenge = { id: 'x', user_id: 'u', contact_id: 'c', purpose, code_digest: Buffer.from(digestChallengeCode(key, { ...params, purpose }, params.code)), expires_at: new Date(now.getTime() + 60000), attempts_count: 0, max_attempts: 3, consumed_at: null };
  const calls = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql, values) { calls.push([sql, values]); if (sql.startsWith('SELECT id,')) return [[challenge], []]; if (sql.startsWith('SELECT c.type')) return [[{ type, account_status: status }], []]; return [{ affectedRows: 1 }, []]; }
  };
  params.pool = { async getConnection() { return connection; } };
  return { params, calls };
}
test('phone verification consumes code, verifies contact and activates pending user atomically', async () => {
  const { params, calls } = setup();
  assert.equal(await verifyContact(params), true);
  assert.ok(calls.some(call => Array.isArray(call) && call[0].includes("SET account_status = 'active'")));
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('email verification does not activate pending user', async () => {
  const { params, calls } = setup('email');
  assert.equal(await verifyContact(params), true);
  assert.equal(calls.some(call => Array.isArray(call) && call[0].includes("SET account_status = 'active'")), false);
});
test('suspended users cannot verify and challenge consumption is rolled back', async () => {
  const { params, calls } = setup('phone', 'suspended');
  await assert.rejects(verifyContact(params));
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
});
test('failure issuing a session rolls back contact verification and activation', async () => {
  const { params, calls } = setup();
  params.onVerified = async () => { throw new Error('session insert failed'); };
  await assert.rejects(verifyContact(params), /session insert failed/);
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
});
