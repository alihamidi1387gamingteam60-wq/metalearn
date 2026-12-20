import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localFakeSmsEnabled } from '../dist/config/local-fake-sms.js';
import { createApp } from '../dist/app.js';
import { createRecoveryService } from '../dist/modules/auth/recovery-service.js';
import { matchesChallengeCode } from '../dist/modules/auth/challenge-code.js';

const base = { NODE_ENV: 'development', DB_HOST: '127.0.0.1', DB_NAME: 'metalearn_test_local', AUTH_LOCAL_FAKE_SMS: 'true' };
test('fake SMS is opt-in and fails closed outside loopback development databases', () => {
  assert.equal(localFakeSmsEnabled({}, []), false);
  assert.equal(localFakeSmsEnabled(base, ['http://localhost:3000']), true);
  assert.equal(localFakeSmsEnabled({ ...base, DB_NAME: 'metalearnAcademy' }, ['http://localhost:3000']), true);
  for (const env of [{ ...base, NODE_ENV: 'production' }, { ...base, NODE_ENV: 'test' }, { ...base, DB_HOST: 'remote' }, { ...base, DB_NAME: '' }, { ...base, AUTH_LOCAL_FAKE_SMS: 'TRUE' }]) {
    assert.throws(() => localFakeSmsEnabled(env, ['http://localhost:3000']));
  }
  assert.throws(() => localFakeSmsEnabled(base, ['https://example.com']));
});

test('routes reject five digits by default and accept them only in explicit fake mode', async () => {
  for (const fake of [false, true]) {
    let calls = 0;
    const recovery = { async verify(_token, code) { calls++; assert.equal(code, '12345'); return 'G'.repeat(43); } };
    const origin = 'http://localhost:3000';
    const server = createApp([origin], { localFakeSms: fake, recovery }).listen(0, '127.0.0.1');
    try {
      await new Promise(resolve => server.once('listening', resolve));
      const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
      const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
      const cookie = csrf.headers.get('set-cookie').split(';')[0];
      const token = (await csrf.json()).data.csrfToken;
      const response = await fetch(`${root}/recovery/verify`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': token }, body: JSON.stringify({ code: '12345' }) });
      assert.equal(response.status, fake ? 200 : 400);
      assert.equal(calls, fake ? 1 : 0);
    } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
  }
});

test('only phone recovery uses the fixed test challenge; email keeps a random six-digit code', async () => {
  for (const channel of ['phone', 'email']) {
    let challenge; const sent = [];
    const connection = { async beginTransaction() {}, async commit() {}, async rollback() {}, release() {}, async execute(sql, args) {
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT u.id AS user_id')) return [[{ user_id: 'u', contact_id: 'c', value: channel === 'phone' ? '+989121234567' : 'person@example.test' }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) challenge = { id: args[0], contact: args[2], digest: args[3].toString('utf8') };
      return [{ affectedRows: 1 }, []];
    } };
    const pool = { async getConnection() { return connection; }, async execute() { return [[{ user_id: 'u', contact_id: 'c', value: channel === 'phone' ? '+989121234567' : 'person@example.test' }], []]; } };
    const key = Buffer.alloc(32, 1);
    const service = createRecoveryService(pool, { async sendVerificationCode(_to, code) { sent.push(code); } }, { async sendRecoveryCode(_to, code) { sent.push(code); } }, key, Buffer.alloc(32, 2), true);
    await service.request(channel === 'phone' ? '09121234567' : 'person@example.test', channel, '127.0.0.1');
    assert.equal(sent.length, 1);
    if (channel === 'phone') assert.equal(sent[0], '012345');
    assert.ok(matchesChallengeCode(key, { challengeId: challenge.id, contactId: challenge.contact, purpose: 'password_recovery' }, sent[0], challenge.digest));
  }
});
