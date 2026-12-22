import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restartExpiredRegistration } from '../dist/modules/auth/services/restart-registration.js';

const now = new Date('2026-01-01T00:00:00Z');
const input = { fullName: 'Test User', phone: '09121234567', password: 'Long valid passphrase 1', confirmPassword: 'Long valid passphrase 1', termsAccepted: true };
function fixture({ status = 'pending', verified = null, flows = [{ expires_at: new Date(now.getTime() - 1), consumed_at: null }], state = { contact_count: 1, session_count: 0, identity_count: 0, elevated_count: 0 } } = {}) {
  const calls = [], sent = [];
  const connection = { async beginTransaction() {}, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() {}, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT c.id AS contact_id')) return [[{ contact_id: 'c', user_id: 'u', account_status: status, verified_at: verified }], []];
    if (sql.startsWith('SELECT expires_at')) return [flows, []];
    if (sql.startsWith('SELECT (SELECT COUNT')) return [[state], []];
    return [{ affectedRows: 1 }, []];
  } };
  const pool = { async getConnection() { return connection; } }, sms = { async sendVerificationCode(...args) { sent.push(args); } };
  return { calls, sent, run: () => restartExpiredRegistration(pool, sms, Buffer.alloc(32, 1), input, Buffer.alloc(32, 2), now) };
}
test('expired isolated pending signup can restart without deleting an existing account', async () => {
  const f = fixture(); assert.equal(await f.run(), true); assert.equal(f.sent.length, 1);
  assert.ok(f.calls.some(c => Array.isArray(c) && c[0].startsWith('INSERT INTO registration_flows')));
  assert.ok(f.calls.some(c => Array.isArray(c) && c[0].startsWith('UPDATE password_credentials') && c[1][0].startsWith('$argon2id$')));
  assert.equal(f.calls.some(c => Array.isArray(c) && c[0].startsWith('DELETE')), false);
});
test('active, verified, unexpired, consumed or linked accounts are not restarted', async () => {
  for (const options of [
    { status: 'active' }, { verified: now }, { flows: [] }, { flows: [{ expires_at: new Date(now.getTime() + 1), consumed_at: null }] },
    { flows: [{ expires_at: new Date(now.getTime() - 1), consumed_at: now }] },
    { state: { contact_count: 2, session_count: 0, identity_count: 0, elevated_count: 0 } },
    { state: { contact_count: 1, session_count: 1, identity_count: 0, elevated_count: 0 } },
    { state: { contact_count: 1, session_count: 0, identity_count: 1, elevated_count: 0 } },
    { state: { contact_count: 1, session_count: 0, identity_count: 0, elevated_count: 1 } }
  ]) {
    const f = fixture(options); assert.equal(await f.run(), false); assert.equal(f.sent.length, 0); assert.ok(f.calls.includes('rollback'));
    assert.equal(f.calls.some(c => Array.isArray(c) && c[0].startsWith('UPDATE')), false);
  }
});
