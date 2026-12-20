import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFarazSecurityNoticeProvider } from '../dist/modules/sms/faraz-security-notice.js';
import { SmsConfigurationError, SmsDeliveryError } from '../dist/modules/sms/faraz-sms-provider.js';
import { processSecurityNotification } from '../dist/modules/notifications/security-worker.js';

const env = { SMS_PROVIDER: 'farazsms', SMS_API_KEY: 'test', SMS_SENDER_ID: 'line', SMS_SECURITY_PATTERN_CODE: 'approved-pattern', SMS_SECURITY_ATTRIBUTES: '{"event":"password"}' };
test('security notice uses separate configured pattern and rejects unsafe configuration', async () => {
  let sent;
  const provider = createFarazSecurityNoticeProvider(env, async (url, options) => { sent = { url, body: JSON.parse(options.body) }; return new Response(JSON.stringify({ status: 'success' }), { status: 200 }); });
  await provider.sendPasswordChangedNotice('+989121234567');
  assert.equal(sent.body.code, 'approved-pattern'); assert.equal(sent.body.recipient, '09121234567'); assert.deepEqual(sent.body.attributes, { event: 'password' });
  assert.throws(() => createFarazSecurityNoticeProvider({ ...env, SMS_SECURITY_ATTRIBUTES: '{' }), SmsConfigurationError);
  assert.throws(() => createFarazSecurityNoticeProvider({ ...env, SMS_SECURITY_ATTRIBUTES: '{"x":3}' }), SmsConfigurationError);
  await assert.rejects(provider.sendPasswordChangedNotice('invalid'), SmsDeliveryError);
});
function fixture({ phone = '+989121234567', attempts = 0, affectedRows = 1 } = {}) {
  const calls = [], notices = [];
  const connection = { async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql, params) { calls.push([sql, params]); if (sql.startsWith('SELECT id,')) return [[{ id: 'event', user_id: 'user', attempts }], []]; if (sql.startsWith('SELECT c.value')) return [phone ? [{ value: phone }] : [], []]; return [{ affectedRows: 1 }, []]; } };
  const pool = { async getConnection() { return connection; }, async execute(sql, params) { calls.push([sql, params]); return [{ affectedRows }, []]; } };
  const sms = { async sendPasswordChangedNotice(number) { assert.equal(calls.at(-1), 'release'); notices.push(number); } };
  return { calls, notices, pool, sms };
}
test('worker claims event and records provider acceptance, not delivery', async () => {
  const { calls, notices, pool, sms } = fixture();
  assert.equal(await processSecurityNotification(pool, sms), 'accepted');
  assert.deepEqual(notices, ['+989121234567']);
  assert.ok(calls.some(c => Array.isArray(c) && c[0].includes('SKIP LOCKED')));
  assert.ok(calls.some(c => Array.isArray(c) && c[0].includes('lease_token = ?')));
});
test('worker does not invent a fallback if no verified phone exists', async () => {
  const { calls, notices, pool, sms } = fixture({ phone: null });
  assert.equal(await processSecurityNotification(pool, sms), 'needs_review'); assert.equal(notices.length, 0);
  assert.ok(calls.some(c => Array.isArray(c) && c[0].includes("status = 'needs_review'")));
});
test('delivery errors are retried and eventually marked failed', async () => {
  const a = fixture(); a.sms.sendPasswordChangedNotice = async () => { throw new Error('sensitive provider data'); };
  assert.equal(await processSecurityNotification(a.pool, a.sms), 'retry');
  const b = fixture({ attempts: 4 }); b.sms.sendPasswordChangedNotice = async () => { throw new Error('sensitive provider data'); };
  assert.equal(await processSecurityNotification(b.pool, b.sms), 'failed');
  const c = fixture({ affectedRows: 0 }); assert.equal(await processSecurityNotification(c.pool, c.sms), 'lost_lease');
});

test('expired leases cannot retry indefinitely after worker crashes', async () => {
  const { calls, notices, pool, sms } = fixture({ attempts: 5 });
  assert.equal(await processSecurityNotification(pool, sms), 'failed');
  assert.equal(notices.length, 0);
  assert.ok(calls.some(c => Array.isArray(c) && c[0].includes("status = 'failed'")));
});
