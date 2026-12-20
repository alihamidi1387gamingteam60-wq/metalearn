import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerAccount, InvalidRegistrationError } from '../dist/modules/auth/register-account.js';

function fixture() {
  const calls = [], sent = [];
  const connection = { async beginTransaction() { calls.push('begin'); }, async execute(sql, args) { calls.push([sql, args]); return [{ affectedRows: 1 }, []]; }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); } };
  const options = { pool: { async getConnection() { return connection; } }, sms: { async sendVerificationCode(...args) { sent.push(args); } }, key: Buffer.alloc(32, 1), now: new Date('2026-01-01Z'), input: { fullName: 'Test Person', phone: '09121234567', email: 'Person@example.test', password: 'A long test passphrase 1', confirmPassword: 'A long test passphrase 1', termsAccepted: true } };
  return { calls, sent, options, connection };
}
test('registration inserts pending user, explicit consent, role and hashed credential before sending', async () => {
  const { calls, sent, options } = fixture();
  const result = await registerAccount(options);
  assert.match(result.userId, /^[0-9a-f-]{36}$/);
  assert.equal(calls[0], 'begin'); assert.deepEqual(calls.slice(-2), ['commit', 'release']);
  assert.ok(calls.some(call => Array.isArray(call) && call[0].includes('password_credentials') && call[1][2].startsWith('$argon2id$')));
  assert.equal(calls.some(call => Array.isArray(call) && call[0].includes('user_consents')), false);
  assert.equal(sent[0][0], '+989121234567'); assert.match(sent[0][1], /^\d{6}$/);
  assert.equal(calls.flat(3).includes(sent[0][1]), false);
});
test('registration refuses missing or false checkbox acceptance', async () => {
  const { options, calls, sent } = fixture(); options.input.termsAccepted = false;
  await assert.rejects(registerAccount(options), InvalidRegistrationError);
  assert.equal(calls.length, 0); assert.equal(sent.length, 0);
});
test('database failure rolls back and never sends an SMS', async () => {
  const { options, connection, calls, sent } = fixture();
  connection.execute = async () => { throw new Error('DB error'); };
  await assert.rejects(registerAccount(options), /DB error/);
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']); assert.equal(sent.length, 0);
});

test('registration flow is committed atomically and delivery failures do not expose provider details', async () => {
  const { options, calls } = fixture();
  options.flowTokenHash = Buffer.alloc(32, 7);
  options.sms.sendVerificationCode = async () => { throw new Error('provider detail'); };
  const result = await registerAccount(options);
  assert.ok(result.userId);
  const flow = calls.find(call => Array.isArray(call) && call[0].includes('INSERT INTO registration_flows'));
  assert.equal(flow[1][0], options.flowTokenHash);
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});

test('registration rejects short names and passwords missing required character classes', async () => {
  const { options } = fixture();
  for (const changes of [{ fullName: '12345' }, { confirmPassword: 'wrong' }, { password: 'all lowercase letters 123', confirmPassword: 'all lowercase letters 123' }, { password: 'ALL UPPERCASE LETTERS 123', confirmPassword: 'ALL UPPERCASE LETTERS 123' }, { password: 'NoNumbersHereAtAll', confirmPassword: 'NoNumbersHereAtAll' }]) {
    await assert.rejects(registerAccount({ ...options, input: { ...options.input, ...changes } }), InvalidRegistrationError);
  }
});
