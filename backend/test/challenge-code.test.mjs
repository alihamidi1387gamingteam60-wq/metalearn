import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { digestChallengeCode, generateChallengeCode, matchesChallengeCode, readChallengeKey } from '../dist/modules/auth/support/challenge-code.js';

const key = randomBytes(32);
const binding = { challengeId: 'challenge-1', contactId: 'contact-1', purpose: 'phone_verification' };

test('generates a six digit code and requires a sufficiently long key', () => {
  assert.match(generateChallengeCode(), /^\d{6}$/);
  assert.deepEqual(readChallengeKey(key.toString('base64')), key);
  assert.throws(() => readChallengeKey('short'));
  assert.throws(() => readChallengeKey(Buffer.alloc(31).toString('base64')));
});

test('digest is bound to challenge, contact and purpose and validates full code', () => {
  const digest = digestChallengeCode(key, binding, '001234');
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(matchesChallengeCode(key, binding, '001234', digest), true);
  assert.equal(matchesChallengeCode(key, binding, '001235', digest), false);
  assert.equal(matchesChallengeCode(key, { ...binding, purpose: 'password_recovery' }, '001234', digest), false);
  assert.equal(matchesChallengeCode(key, { ...binding, contactId: 'other' }, '001234', digest), false);
  assert.equal(matchesChallengeCode(key, { ...binding, challengeId: 'other' }, '001234', digest), false);
  assert.equal(matchesChallengeCode(key, binding, '001234', 'bad'), false);
});
