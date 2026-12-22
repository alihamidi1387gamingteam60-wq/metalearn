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

test('temporary fixed phone code accepts older exhausted and expired phone challenges only once', async () => {
  const { row, run } = fixture();
  row.codeDigest = digestChallengeCode(key, binding, '654321');
  row.attemptsCount = 9;
  row.expiresAt = new Date(now.getTime() - 1000);
  assert.deepEqual(await run({ code: '12345', acceptFixedPhoneCode: true }), { ok: true, value: 'verified' });
  assert.deepEqual(await run({ code: '12345', acceptFixedPhoneCode: true }), { ok: false });
});
test('fixed phone code does not bypass email challenge validation', async () => {
  const { row, run } = fixture();
  row.purpose = 'email_verification';
  assert.deepEqual(await run({ purpose: 'email_verification', code: '12345', acceptFixedPhoneCode: true }), { ok: false });
});
