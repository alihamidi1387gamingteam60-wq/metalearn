import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resetSchema } from '../dist/modules/auth/validators/recovery-validators.js';
import { hashPassword, isValidPassword, verifyPassword } from '../dist/modules/auth/support/password.js';

test('password policy measures code points and bounds bytes', () => {
  assert.equal(isValidPassword('Ab12345'), false);
  assert.equal(isValidPassword('Ab123456'), true);
  assert.equal(isValidPassword('😀'.repeat(5) + 'Aa1'), true);
  assert.equal(isValidPassword('😀'.repeat(4) + 'Aa1'), false);
  assert.equal(isValidPassword('Aa1' + 'x'.repeat(126)), false);
  assert.equal(isValidPassword('😀'.repeat(15)), false);
  assert.equal(isValidPassword('😀'.repeat(12) + 'Aa1'), true);
  assert.equal(isValidPassword('all lowercase letters 123'), false);
  assert.equal(isValidPassword('ALL UPPERCASE LETTERS 123'), false);
  assert.equal(isValidPassword('NoNumbersHereAtAll'), false);
  assert.equal(isValidPassword('a'.repeat(129)), false);
});
test('Argon2id password hashes are salted and verified safely', async () => {
  const password = 'A long test passphrase 1';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.match(first, /^\$argon2id\$/);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(first, password), true);
  assert.equal(await verifyPassword(first, 'wrong'), false);
  assert.equal(await verifyPassword('invalid', password), false);
  await assert.rejects(hashPassword('short'));
});

test('recovery validator accepts the new minimum without accepting seven ASCII characters', () => {
  assert.equal(resetSchema.validate({newPassword:'Ab123456'}).error, undefined);
  assert.ok(resetSchema.validate({newPassword:'Ab12345'}).error);
});
