import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPasswordChecks, isPasswordChecklistComplete, isValidFullName, isValidPhone, isValidEmail, validNewPassword } from '../src/features/auth/validation';

test('new account validation requires a name longer than five characters and a valid Iranian mobile', () => {
  assert.equal(isValidFullName(' 12345 '), false);
  assert.equal(isValidFullName('آزاده نوری'), true);
  assert.equal(isValidPhone('۰۹۱۲۱۲۳۴۵۶۷'), true);
  assert.equal(isValidPhone('02112345678'), false);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isValidEmail('person@example.com'), true);
  assert.equal(isValidEmail('person@'), false);
});
test('new passwords require length, uppercase, lowercase, number and matching confirmation', () => {
  const password = 'Valid password 123';
  assert.equal(validNewPassword(password), true);
  assert.equal(validNewPassword('Ab12345'), false);
  assert.equal(validNewPassword('Ab123456'), true);
  assert.equal(validNewPassword('😀😀😀😀😀Aa1'), true);
  assert.equal(validNewPassword('😀😀😀😀Aa1'), false);
  assert.equal(validNewPassword('Aa1' + 'x'.repeat(126)), false);
  assert.equal(validNewPassword('a long lowercase password 123'), false);
  assert.equal(validNewPassword('A LONG UPPERCASE PASSWORD 123'), false);
  assert.equal(validNewPassword('NoNumbersInThisPassword'), false);
  assert.equal(isPasswordChecklistComplete(getPasswordChecks(password, 'different')), false);
  assert.equal(isPasswordChecklistComplete(getPasswordChecks(password, password)), true);
});
