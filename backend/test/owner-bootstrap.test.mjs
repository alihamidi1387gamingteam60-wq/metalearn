import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword } from '../dist/modules/auth/support/password.js';
import { bootstrapOwner, normalizeOwnerIdentifier } from '../dist/modules/auth/services/owner-bootstrap.js';

const emailValue = 'test.owner@gmail.com', phoneValue = '+989121234567', password = 'A very strong password 93';
const hash = await hashPassword(password);
function setup({ owner = false, missing = '', status = 'active', failInsert = false, failRefreshRevoke = false, noPassword = false } = {}) {
  const credential = { hash: noPassword ? undefined : hash };
  const calls = [], delivered = [], now = new Date('2026-01-01T00:00:00Z');
  const contacts = [
    { id: 'email', user_id: 'u', type: 'email', value: emailValue, normalized_value: Buffer.from(emailValue), verified_at: missing === 'email' ? null : now, account_status: status },
    { id: 'phone', user_id: 'u', type: 'phone', value: phoneValue, normalized_value: Buffer.from(phoneValue), verified_at: missing === 'phone' ? null : now, account_status: status }
  ];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql) {
      calls.push(sql);
      if (sql.startsWith('SELECT password_hash')) return [credential.hash ? [{ password_hash: credential.hash }] : [], []];
      if (sql.startsWith('SELECT attempts, expires_at')) return [[{ attempts: 1, expires_at: new Date(now.getTime() + 3600000) }], []];
      if (sql.startsWith('SELECT id, account_status')) return [[{ account_status: status }], []];
      if (sql.startsWith('SELECT id, user_id')) return [contacts, []];
      if (sql.startsWith('UPDATE refresh_tokens') && failRefreshRevoke) throw new Error('refresh revoke failed');
      if (sql.startsWith('INSERT INTO platform_owner') && failInsert) throw new Error('duplicate owner');
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql, args) {
    if (sql.startsWith('SELECT password_hash')) return [credential.hash ? [{ password_hash: credential.hash }] : [], []];
    if (sql.startsWith('SELECT COUNT')) return [[{ count: owner ? 1 : 0 }], []];
    if (sql.startsWith('SELECT c.id')) return [contacts.filter(c => c.type === args[0] && c.normalized_value.equals(args[1]) && c.verified_at && status === 'active'), []];
    if (sql.startsWith('SELECT id, user_id')) return [contacts, []];
    throw new Error('unexpected SQL');
  } };
  const email = { async sendVerificationCode(to, code) { delivered.push({ to, code }); } }, sms = { async sendVerificationCode(to, code) { delivered.push({ to, code }); } };
  const opts = { pool, email, sms, key: Buffer.alloc(32, 7), rateKey: Buffer.alloc(32, 8), identifier: emailValue, now: () => now, askPassword: async () => password, confirm: async () => true, askCode: async () => delivered[0].code };
  return { opts, calls, delivered, contacts, credential };
}
test('owner identification accepts Gmail or valid normalized mobile', () => {
  assert.equal(normalizeOwnerIdentifier(' TEST.OWNER@gmail.com ').value, emailValue);
  assert.equal(normalizeOwnerIdentifier('09121234567').value, phoneValue);
  assert.equal(normalizeOwnerIdentifier('test@example.com'), null);
});
test('owner Gmail challenge is sent once and successful promotion revokes earlier sessions atomically', async () => {
  const { opts, calls, delivered } = setup(); await bootstrapOwner(opts);
  assert.equal(delivered.length, 1); assert.equal(delivered[0].to, emailValue);
  assert.ok(calls.some(x => x.startsWith('INSERT INTO platform_owner')));
  assert.ok(calls.some(x => x.startsWith('UPDATE auth_sessions')));
  assert.ok(calls.some(x => x.startsWith('UPDATE refresh_tokens')));
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('both verified contacts are required and an existing owner blocks delivery', async () => {
  for (const variant of [{ missing: 'email' }, { missing: 'phone' }, { owner: true }, { status: 'suspended' }]) {
    const { opts, delivered } = setup(variant); await assert.rejects(bootstrapOwner(opts)); assert.equal(delivered.length, 0);
  }
});
test('failed Gmail verification does not promote and duplicate owner insertion rolls back', async () => {
  const a = setup(); a.opts.askCode = async () => 'bad'; await assert.rejects(bootstrapOwner(a.opts)); assert.equal(a.calls.some(x => x.startsWith('INSERT INTO platform_owner')), false);
  const b = setup({ failInsert: true }); await assert.rejects(bootstrapOwner(b.opts)); assert.deepEqual(b.calls.slice(-2), ['rollback', 'release']);
});
test('phone selection uses the existing temporary verification path and requires both contacts', async () => {
  const { opts, delivered } = setup(); opts.identifier = '09121234567'; opts.askCode = async () => '12345';
  await bootstrapOwner(opts); assert.equal(delivered[0].to, phoneValue);
});
test('contact changes before promotion roll back', async () => {
  const { opts, contacts, calls } = setup(); opts.askCode = async () => { contacts[1].verified_at = null; return '123456'; };
  // Use the actual delivered code while changing contact state.
  const sent = []; opts.email = { async sendVerificationCode(_, code) { sent.push(code); } };
  opts.askCode = async () => { contacts[1].verified_at = null; return sent[0]; };
  await assert.rejects(bootstrapOwner(opts), /Contacts changed/); assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
});
test('email expiry and provider failure cannot grant ownership', async () => {
  const a = setup(); let time = new Date('2026-01-01T00:00:00Z'); a.opts.now = () => time;
  a.opts.askCode = async () => { time = new Date(time.getTime() + 601000); return a.delivered[0].code; };
  await assert.rejects(bootstrapOwner(a.opts), /expired/);
  assert.equal(a.calls.some(x => x.startsWith('INSERT INTO platform_owner')), false);
  const b = setup(); b.opts.email = { async sendVerificationCode() { throw new Error('provider error'); } };
  await assert.rejects(bootstrapOwner(b.opts), /provider error/);
  assert.equal(b.calls.some(x => x.startsWith('INSERT INTO platform_owner')), false);
});

test('wrong or absent password blocks code delivery and owner creation', async () => {
  const bad = setup(); bad.opts.askPassword = async () => 'wrong';
  await assert.rejects(bootstrapOwner(bad.opts), /password/i); assert.equal(bad.delivered.length, 0);
  const absent = setup({ noPassword: true }); await assert.rejects(bootstrapOwner(absent.opts), /password/i); assert.equal(absent.delivered.length, 0);
});
test('password changed after verification rolls back owner promotion', async () => {
  const { opts, credential, calls, delivered } = setup();
  opts.askCode = async () => { credential.hash = 'different'; return delivered[0].code; };
  await assert.rejects(bootstrapOwner(opts), /Password changed/);
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
  assert.equal(calls.some(x => x.startsWith('INSERT INTO platform_owner')), false);
});
test('confirmation follows password check and cancellation prevents delivery', async () => {
  const { opts, delivered } = setup(); const order = [];
  opts.askPassword = async () => { order.push('password'); return password; };
  opts.confirm = async () => { order.push('confirm'); return false; };
  await assert.rejects(bootstrapOwner(opts), /cancelled/); assert.deepEqual(order, ['password', 'confirm']); assert.equal(delivered.length, 0);
});

test('failure revoking refresh tokens rolls back ownership and session revocation', async () => {
  const { opts, calls } = setup({ failRefreshRevoke: true });
  await assert.rejects(bootstrapOwner(opts), /refresh revoke failed/);
  assert.deepEqual(calls.slice(-2), ['rollback', 'release']);
});
