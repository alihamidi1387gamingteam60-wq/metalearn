import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestChallengeCode } from '../dist/modules/auth/support/challenge-code.js';
import { consumeChallenge } from '../dist/modules/auth/support/challenge-lifecycle.js';

const key = Buffer.alloc(32, 7);
const now = new Date('2026-01-01T00:00:00Z');
const binding = { challengeId: 'c', userId: 'u', contactId: 'p', purpose: 'phone_verification' };
function fixture() {
  const row = { id: 'c', userId: 'u', contactId: 'p', purpose: 'phone_verification', codeDigest: digestChallengeCode(key, binding, '012345'), expiresAt: new Date(now.getTime() + 1000), attemptsCount: 0, maxAttempts: 2, consumedAt: null };
  const tx = { lock: async () => row, recordAttempt: async (_id, attempts, consumedAt) => { row.attemptsCount = attempts; row.consumedAt = consumedAt; } };
  const store = { transaction: async fn => fn(tx) };
  const run = (overrides = {}) => consumeChallenge({ store, key, ...binding, code: '012345', now, onSuccess: async () => 'verified', ...overrides });
  return { row, run };
}
test('consumes a valid challenge once', async () => {
  const { row, run } = fixture();
  assert.deepEqual(await run(), { ok: true, value: 'verified' });
  assert.equal(row.attemptsCount, 1);
  assert.deepEqual(await run(), { ok: false });
});
test('wrong codes spend attempts and eventually lock the challenge', async () => {
  const { row, run } = fixture();
  assert.deepEqual(await run({ code: 'wrong' }), { ok: false });
  assert.deepEqual(await run({ code: '999999' }), { ok: false });
  assert.equal(row.attemptsCount, 2);
  assert.deepEqual(await run(), { ok: false });
});
test('expired or mismatched context never invokes success', async () => {
  const { row, run } = fixture();
  assert.deepEqual(await run({ userId: 'other' }), { ok: false });
  assert.deepEqual(await run({ purpose: 'password_recovery' }), { ok: false });
  assert.deepEqual(await run({ now: row.expiresAt }), { ok: false });
  assert.equal(row.attemptsCount, 0);
});

test('expired and exhausted challenges are rejected', async () => {
  const { row, run } = fixture();
  row.attemptsCount = row.maxAttempts;
  assert.deepEqual(await run(), { ok: false });
  row.attemptsCount = 0; row.expiresAt = new Date(now.getTime() - 1);
  assert.deepEqual(await run(), { ok: false });
});

test('previous challenge digest versions cannot validate after the provider transition', async () => {
  const { createHmac } = await import('node:crypto');
  const { row, run } = fixture();
  row.codeDigest = createHmac('sha256', key).update(JSON.stringify(['metalearn-otp-v1', binding.challengeId, binding.contactId, binding.purpose, '012345']), 'utf8').digest('hex');
  assert.deepEqual(await run(), { ok: false });
});
