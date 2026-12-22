import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

const accessTokens = { async issue() { return { token: 'access-token', expiresAt: new Date(Date.now() + 60000) }; }, async verify() { return null; } };

test('password routes enforce CSRF, strict body and secure session cookies', async () => {
  const calls = [];
  const auth = {
    async login(identifier, password) { calls.push([identifier, password]); return password === 'correct-password' ? { session: { token: 'secret-token', sessionId: 's', userId: 'u', expiresAt: new Date(Date.now() + 60000) }, user: { id: 'u', displayName: 'Test' } } : null; },
    async me(token) { return token === 'access-token' ? { id: 'u', displayName: 'Test' } : null; },
    async refresh(token) { return token === 'secret-token' ? { session: { token: 'rotated-token', expiresAt: new Date(Date.now() + 60000) }, user: { id: 'u', displayName: 'Test' } } : null; },
    async logout(token) { calls.push(['logout', token]); },
    async logoutAll(token) { calls.push(['logout-all', token]); }
  };
  const authorization = createAuthorization(async token => { const user = await auth.me(token); return user ? { user, sessionId: 's', roles: ['user'], expiresAt: new Date(Date.now() + 60000) } : null; }, true);
  const server = createApp(['http://localhost:3000'], { authorization, accessTokens, secureCookies: true, passwordAuth: auth }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1`;
    const origin = 'http://localhost:3000';
    const csrf = await fetch(`${root}/auth/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0];
    const csrfToken = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: csrfCookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken };
    const post = (path, body, h = headers) => fetch(`${root}/auth/${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post('login', { identifier: 'test@example.test', password: 'correct-password' }, { Origin: origin, 'Content-Type': 'application/json' })).status, 403);
    assert.equal((await post('login', { identifier: 'test@example.test', password: 'correct-password', role: 'owner' })).status, 400);
    assert.equal((await post('login', { identifier: 'test@example.test', password: 'wrong' })).status, 401);
    const login = await post('login', { identifier: 'test@example.test', password: 'correct-password' });
    assert.equal(login.status, 200); assert.equal(login.headers.get('cache-control'), 'no-store');
    const sessionCookie = login.headers.get('set-cookie');
    assert.match(sessionCookie, /^__Host-metalearn-session=/); assert.match(sessionCookie, /HttpOnly/); assert.match(sessionCookie, /Secure/);
    assert.equal(JSON.stringify(await login.json()).includes('secret-token'), false);
    assert.match(sessionCookie, /__Host-metalearn-access=access-token/);
    const cookie = `${csrfCookie}; ${sessionCookie.split(';')[0]}; __Host-metalearn-access=access-token`;
    const me = await fetch(`${root}/me`, { headers: { Cookie: cookie } });
    assert.deepEqual((await me.json()).data.user, { id: 'u', displayName: 'Test' });
    const refresh = await post('refresh', {}, { ...headers, Cookie: cookie });
    assert.equal(refresh.status, 200); assert.match(refresh.headers.get('set-cookie'), /rotated-token/);
    const logout = await post('logout', {}, { ...headers, Cookie: cookie });
    assert.equal(logout.status, 204); assert.deepEqual(calls.at(-1), ['logout', 'secret-token']);
    const logoutAll = await post('logout-all', {}, { ...headers, Cookie: cookie });
    assert.equal(logoutAll.status, 204); assert.deepEqual(calls.at(-1), ['logout-all', 'secret-token']);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
