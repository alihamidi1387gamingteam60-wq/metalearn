import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/authorization.js';
import { createEmailVerification } from '../dist/modules/auth/email-verification.js';

const accessTokens = { async issue() { return { token: 'access-token', expiresAt: new Date(Date.now() + 60000) }; }, async verify() { return { userId: 'owner-user', sessionId: '11111111-1111-4111-8111-111111111111' }; } };

test('email routes require CSRF and a valid session and bind service calls to the session user', async () => {
  const calls = [];
  const auth = { async me(token) { return token === 'access-token' ? { id: 'owner-user', displayName: 'Test' } : null; } };
  const emailVerification = { async add(userId, token, email) { calls.push(['add', userId, token, email]); return 'accepted'; }, async send(userId) { calls.push(['send', userId]); }, async verify(userId, code) { calls.push(['verify', userId, code]); return code === '123456'; } };
  const authorization = createAuthorization(async token => { const user = await auth.me(token); return user ? { user, sessionId: '11111111-1111-4111-8111-111111111111', roles: ['user'], expiresAt: new Date(Date.now() + 60000) } : null; }, false);
  const server = createApp(['http://localhost:3000'], { authorization, accessTokens, passwordAuth: auth, emailVerification }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const cookie = csrf.headers.get('set-cookie').split(';')[0], token = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: `${cookie}; metalearn-session=session; metalearn-access=access-token`, 'X-CSRF-Token': token, 'Content-Type': 'application/json' };
    const post = (path, body, h = headers) => fetch(`${root}/${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post('email/send-code', {} , { ...headers, Cookie: cookie })).status, 401);
    assert.equal((await post('email/send-code', { userId: 'another' })).status, 400);
    assert.equal((await post('email/add', { email: 'person@example.test', userId: 'other' })).status, 400);
    assert.equal((await post('email/add', { email: 'person@example.test' })).status, 202);
    assert.equal((await post('email/send-code', {})).status, 202);
    assert.equal((await post('email/verify-code', { code: '654321' })).status, 400);
    assert.equal((await post('email/verify-code', { code: '123456' })).status, 200);
    assert.deepEqual(calls, [['add', 'owner-user', '11111111-1111-4111-8111-111111111111', 'person@example.test'], ['send', 'owner-user'], ['verify', 'owner-user', '654321'], ['verify', 'owner-user', '123456']]);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('email verification service records a bounded, scoped challenge and sends after commit', async () => {
  const calls = [], sent = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql, args) { calls.push([sql, args]); if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []]; if (sql.startsWith('SELECT c.id')) return [[{ id: 'contact', value: 'person@example.test' }], []]; return [{ affectedRows: 1 }, []]; }
  };
  const pool = { async getConnection() { return connection; } };
  const provider = { async sendVerificationCode(to, code) { sent.push([to, code]); assert.equal(calls.at(-1), 'release'); } };
  const service = createEmailVerification(pool, provider, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  await service.send('user', '127.0.0.1');
  assert.equal(sent[0][0], 'person@example.test'); assert.match(sent[0][1], /^\d{6}$/);
  const insert = calls.find(c => Array.isArray(c) && c[0].startsWith('INSERT INTO auth_challenges'));
  assert.equal(insert[1][1], 'user'); assert.equal(insert[1][2], 'contact');
  assert.equal(insert[1][3].includes(sent[0][1]), false);
});

test('adding email needs a recent matching session and creates only an unverified contact', async () => {
  let eligible = true; const calls = [], sent = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT s.user_id')) return [eligible ? [{ user_id: 'user' }] : [], []];
      if (sql.startsWith('SELECT id, value FROM user_contacts')) return [[], []];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; } };
  const provider = { async sendVerificationCode(to, code) { sent.push([to, code]); assert.equal(calls.at(-1), 'release'); } };
  const service = createEmailVerification(pool, provider, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  assert.equal(await service.add('user', '11111111-1111-4111-8111-111111111111', 'Person@example.test', '127.0.0.1'), 'accepted');
  assert.equal(sent[0][0], 'person@example.test');
  const insert = calls.find(c => Array.isArray(c) && c[0].startsWith('INSERT INTO user_contacts'));
  assert.ok(insert); assert.equal(insert[0].includes('verified_at'), false);
  const lock = calls.find(c => Array.isArray(c) && c[0].startsWith('SELECT s.user_id'));
  assert.match(lock[0], /created_at >=/); assert.match(lock[0], /FOR UPDATE/);
  eligible = false; sent.length = 0;
  assert.equal(await service.add('user', '11111111-1111-4111-8111-111111111111', 'other@example.test', '127.0.0.1'), 'reauth');
  assert.equal(sent.length, 0);
});

test('development diagnostics distinguish delivery outcomes without exposing contact or provider details', async () => {
  let contact = { id: 'contact', value: 'private@example.test' }, attempts = 1, failProvider = false;
  const events = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql) {
      if (sql.startsWith('SELECT attempts')) return [[{ attempts }], []];
      if (sql.startsWith('SELECT c.id')) return [contact ? [contact] : [], []];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; } };
  const provider = { async sendVerificationCode() { if (failProvider) throw new Error('secret provider data'); } };
  const service = createEmailVerification(pool, provider, Buffer.alloc(32, 1), Buffer.alloc(32, 2), event => events.push(event));
  await service.send('user', '127.0.0.1');
  failProvider = true; await service.send('user', '127.0.0.1');
  contact = null; await service.send('user', '127.0.0.1');
  attempts = 100; await service.send('user', '127.0.0.1');
  assert.deepEqual(events, ['send_provider_accepted', 'send_provider_error', 'send_no_unverified_contact', 'send_limited']);
  assert.equal(JSON.stringify(events).includes('private'), false);
  assert.equal(JSON.stringify(events).includes('secret'), false);
});
