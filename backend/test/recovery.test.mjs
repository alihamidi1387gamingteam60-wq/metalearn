import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createRecoveryService } from '../dist/modules/auth/services/recovery-service.js';

test('recovery routes use generic requests, CSRF and separate scoped HttpOnly cookies', async () => {
  const calls = [];
  const recovery = {
    async request(identifier, channel) { calls.push(['request', identifier, channel]); return 'F'.repeat(43); },
    async verify(flow, code) { calls.push(['verify', flow, code]); return code === '123456' ? 'G'.repeat(43) : null; },
    async reset(grant, password) { calls.push(['reset', grant, password]); return grant === 'G'.repeat(43); }
  };
  const server = createApp(['http://localhost:3000'], { recovery, secureCookies: true }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0], csrfToken = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: csrfCookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken };
    const post = (path, body, h = headers) => fetch(`${root}/${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post('recovery/request', { identifier: 'person@example.test', channel: 'email', userId: 'x' })).status, 400);
    const request = await post('recovery/request', { identifier: 'person@example.test', channel: 'email' });
    assert.equal(request.status, 202); const flowCookie = request.headers.get('set-cookie');
    assert.match(flowCookie, /^__Host-metalearn-recovery=/); assert.match(flowCookie, /HttpOnly/);
    const flowHeaders = { ...headers, Cookie: `${csrfCookie}; ${flowCookie.split(';')[0]}` };
    assert.equal((await post('recovery/verify', { code: '000000' }, flowHeaders)).status, 400);
    const verify = await post('recovery/verify', { code: '123456' }, flowHeaders); assert.equal(verify.status, 200);
    const cookies = verify.headers.get('set-cookie'); assert.match(cookies, /__Host-metalearn-reset=/); assert.equal(JSON.stringify(await verify.json()).includes('G'.repeat(43)), false);
    const grantCookie = cookies.match(/__Host-metalearn-reset=[^;]+/)[0];
    const reset = await post('recovery/reset-password', { newPassword: 'long test password phrase' }, { ...headers, Cookie: `${csrfCookie}; ${grantCookie}` });
    assert.equal(reset.status, 204); assert.match(reset.headers.get('set-cookie'), /__Host-metalearn-session=/); assert.deepEqual(calls.at(-1), ['reset', 'G'.repeat(43), 'long test password phrase']);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('recovery binds channel, single-use grant and session revocation to one user', async () => {
  let flow, challenge, grantHash, grantUsed = false; const calls = [], sent = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT u.id AS user_id, c.id')) return [[{ user_id: 'u', contact_id: 'c', value: 'person@example.test' }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) challenge = { id: args[0], user_id: args[1], contact_id: args[2], purpose: 'password_recovery', code_digest: args[3], expires_at: args[4], attempts_count: 0, max_attempts: 5, consumed_at: null };
      if (sql.startsWith('INSERT INTO recovery_flows')) flow = { user_id: args[1], contact_id: args[2], challenge_id: args[3] };
      if (sql.startsWith('SELECT id, user_id, contact_id')) return [[challenge], []];
      if (sql.startsWith('SELECT f.user_id')) return [[flow], []];
      if (sql.startsWith('INSERT INTO password_reset_grants')) grantHash = args[0];
      if (sql.startsWith('SELECT g.user_id')) return [!grantUsed && grantHash?.equals(args[0]) ? [{ user_id: 'u' }] : [], []];
      if (sql.startsWith('UPDATE password_reset_grants')) grantUsed = true;
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT u.id AS user_id')) return [[{ user_id: 'u', contact_id: 'c', value: 'person@example.test' }], []];
    if (sql.startsWith('SELECT user_id, contact_id, challenge_id, (SELECT type FROM user_contacts')) return [[flow], []];
    throw new Error('Unexpected query');
  } };
  const sms = { async sendVerificationCode() { throw new Error('wrong channel'); } };
  const email = { async sendRecoveryCode(to, code) { sent.push([to, code]); } };
  const service = createRecoveryService(pool, sms, email, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  const flowToken = await service.request('person@example.test', 'email', '127.0.0.1');
  assert.equal(sent[0][0], 'person@example.test');
  const grant = await service.verify(flowToken, sent[0][1], '127.0.0.1'); assert.match(grant, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await service.reset(grant, 'A long password phrase 1', '127.0.0.1'), true);
  assert.equal(await service.reset(grant, 'A long password phrase 1', '127.0.0.1'), false);
  const revoke = calls.find(([sql]) => sql.startsWith('UPDATE auth_sessions SET status'));
  assert.equal(revoke[1][1], 'u');
  assert.ok(calls.some(([sql]) => sql.startsWith('UPDATE recovery_flows SET consumed_at') && sql.includes('WHERE user_id')));
  assert.ok(calls.some(([sql]) => sql.startsWith('INSERT INTO security_notifications')));
});

test('phone recovery consumes a scoped fixed challenge and one-use grant', async () => {
  let flow, challenge, grantHash, grantUsed = false; const calls = [], sent = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT u.id AS user_id, c.id')) return [[{ user_id: 'u', contact_id: 'c', value: '+989121234567' }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) challenge = { id: args[0], user_id: args[1], contact_id: args[2], purpose: 'password_recovery', code_digest: args[3], expires_at: args[4], attempts_count: 0, max_attempts: 5, consumed_at: null };
      if (sql.startsWith('INSERT INTO recovery_flows')) flow = { user_id: args[1], contact_id: args[2], challenge_id: args[3] };
      if (sql.startsWith('SELECT id, user_id, contact_id')) return [[challenge], []];
      if (sql.startsWith('SELECT f.user_id')) return [[flow], []];
      if (sql.startsWith('INSERT INTO password_reset_grants')) grantHash = args[0];
      if (sql.startsWith('SELECT g.user_id')) return [!grantUsed && grantHash?.equals(args[0]) ? [{ user_id: 'u' }] : [], []];
      if (sql.startsWith('UPDATE password_reset_grants')) grantUsed = true;
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT u.id AS user_id')) return [[{ user_id: 'u', contact_id: 'c', value: '+989121234567' }], []];
    if (sql.startsWith('SELECT user_id, contact_id, challenge_id, (SELECT type FROM user_contacts')) return [[flow], []];
    throw new Error('Unexpected query');
  } };
  const sms = { async sendVerificationCode(to, code) { sent.push([to, code]); } };
  const email = { async sendRecoveryCode() { throw new Error('wrong channel'); } };
  const service = createRecoveryService(pool, sms, email, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  const flowToken = await service.request('+989121234567', 'phone', '127.0.0.1');
  assert.equal(sent[0][0], '+989121234567');
  assert.equal(sent[0][1], '012345');
  flow.contact_type = 'phone';
  challenge.code_digest = Buffer.from('0'.repeat(64));
  challenge.expires_at = new Date(0);
  challenge.attempts_count = 5;
  assert.equal(calls.some(([sql]) => sql.includes('auth_rate_limits')), false);
  const grant = await service.verify(flowToken, '12345', '127.0.0.1'); assert.match(grant, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await service.reset(grant, 'A long password phrase 1', '127.0.0.1'), true);
  assert.equal(await service.reset(grant, 'A long password phrase 1', '127.0.0.1'), false);
  const revoke = calls.find(([sql]) => sql.startsWith('UPDATE auth_sessions SET status'));
  assert.equal(revoke[1][1], 'u');
  assert.ok(calls.some(([sql]) => sql.startsWith('UPDATE recovery_flows SET consumed_at') && sql.includes('WHERE user_id')));
  assert.ok(calls.some(([sql]) => sql.startsWith('INSERT INTO security_notifications')));
});

test('recovery diagnostics emit only safe stage and allowlisted database category', async () => {
  const reports = [];
  const pool = { async getConnection() { throw Object.assign(new Error('private sql and number'), { code: 'ECONNREFUSED' }); } };
  const sms = { async sendVerificationCode() {} };
  const email = { async sendRecoveryCode() {} };
  const service = createRecoveryService(pool, sms, email, Buffer.alloc(32, 1), Buffer.alloc(32, 2), (...args) => reports.push(args));
  await assert.rejects(service.request('person@example.test', 'email', '127.0.0.1'));
  assert.deepEqual(reports, [['rate_limit', 'database_connection_refused']]);
  assert.equal(JSON.stringify(reports).includes('private'), false);
  assert.equal(JSON.stringify(reports).includes('person@example.test'), false);
});
