import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAccessTokens } from '../dist/modules/auth/support/access-token.js';
import { createAuthorization, createPrincipalResolver, hasPermission } from '../dist/modules/authorization/middleware/authorization.js';

const userId = '11111111-1111-4111-8111-111111111111';
const sessionId = '22222222-2222-4222-8222-222222222222';
const otherId = '33333333-3333-4333-8333-333333333333';
const accessTokens = createAccessTokens(Buffer.alloc(32, 5).toString('base64'));

test('role permission checks deny unknown permissions and do not invent admin/teacher roles', () => {
  assert.equal(hasPermission(['teacher'], 'profile:read'), true);
  assert.equal(hasPermission(['user'], 'email:manage'), true);
  assert.equal(hasPermission(['admin'], 'profile:read'), false);
  assert.equal(hasPermission(['owner'], 'email:manage'), false);
  assert.equal(hasPermission(['admin'], 'teacher:publish'), false);
  assert.equal(hasPermission(['owner', 'user'], 'profile:read'), true);
  assert.equal(hasPermission(['constructor', '__proto__'], 'profile:read'), false);
  assert.equal(hasPermission(['user'], 'unknown:permission'), false);
});

test('protected routes verify token/session and reload roles; request data cannot select another user', async () => {
  let roles = ['user'], active = true, dbFailure = false;
  const calls = [];
  const pool = { async execute(sql, args) {
    if (dbFailure) throw new Error('private database error');
    if (sql.startsWith('SELECT u.id')) return [active && args[0] === sessionId && args[1] === userId ? [{ id: userId, display_name: 'A', email: null, phone: null, email_verified: 0, phone_verified: 0 }] : [], []];
    if (sql.startsWith('SELECT a.role_id')) return [active && args[0] === userId && args[1] === sessionId ? roles.map(role_id => ({ role_id })) : [], []];
    throw new Error('unexpected SQL');
  } };
  const authorization = createAuthorization(createPrincipalResolver(pool, accessTokens), false);
  const auth = { async login() { return null; } };
  const emailVerification = { async add(user, session, address) { calls.push([user, session, address]); return 'accepted'; }, async send(user) { calls.push([user]); }, async verify() { return true; } };
  const pendingContacts = { async start(user, session, type, value) { calls.push([user, session, type, value]); return 'accepted'; }, async verify(user, type) { calls.push(['verify', user, type]); return true; } };
  const server = createApp(['http://localhost:3000'], { accessTokens, authorization, passwordAuth: auth, emailVerification, pendingContacts }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const origin = 'http://localhost:3000', root = `http://127.0.0.1:${server.address().port}/api/v1`;
    const session = { token: '', userId, sessionId, expiresAt: new Date(Date.now() + 3600000) };
    const jwt = (await accessTokens.issue(session)).token;
    const csrf = await fetch(`${root}/auth/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0], csrfToken = (await csrf.json()).data.csrfToken;
    const accessCookie = `metalearn-access=${jwt}`;
    const headers = { Origin: origin, Cookie: `${csrfCookie}; ${accessCookie}`, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json', 'X-User-Id': otherId, 'X-Role': 'owner' };
    const post = body => fetch(`${root}/auth/contact/start`, { method: 'POST', headers, body: JSON.stringify(body) });
    assert.equal((await fetch(`${root}/me`)).status, 401);
    assert.equal((await fetch(`${root}/me`, { headers: { Cookie: 'metalearn-access=forged' } })).status, 401);
    const me = await fetch(`${root}/me`, { headers });
    assert.equal(me.status, 200); assert.equal((await me.json()).data.user.id, userId);
    assert.equal((await post({ type: 'email', value: 'person@example.test', userId: otherId })).status, 400);
    assert.equal((await post({ type: 'email', value: 'person@example.test' })).status, 202);
    assert.deepEqual(calls[0], [userId, sessionId, 'email', 'person@example.test']);
    const verify = await fetch(`${root}/auth/contact/verify`, { method: 'POST', headers, body: JSON.stringify({ type: 'email', code: '123456' }) });
    assert.equal(verify.status, 200); assert.deepEqual(calls[1], ['verify', userId, 'email']);
    roles = ['admin']; assert.equal((await fetch(`${root}/me`, { headers })).status, 403);
    roles = ['teacher']; assert.equal((await fetch(`${root}/me`, { headers })).status, 200);
    roles = ['unrecognized']; assert.equal((await post({ type: 'email', value: 'person@example.test' })).status, 403);
    roles = ['user']; active = false; assert.equal((await fetch(`${root}/me`, { headers })).status, 401);
    active = true; dbFailure = true; const failed = await post({ type: 'email', value: 'person@example.test' });
    assert.equal(failed.status, 500); assert.equal((await failed.text()).includes('private'), false); assert.equal(calls.length, 2);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
