import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { createAccessTokens } from '../dist/modules/auth/support/access-token.js';

const userId = '11111111-1111-4111-8111-111111111111', sessionId = '22222222-2222-4222-8222-222222222222';
const accessTokens = createAccessTokens(Buffer.alloc(32, 3).toString('base64'));
const session = token => ({ token, userId, sessionId, expiresAt: new Date(Date.now() + 3600000) });

test('JWT access and refresh cookies are separate; rotating and replay revocation disable access', async () => {
  let current = 'A'.repeat(43), active = true;
  const user = { id: userId, displayName: 'Test' };
  const auth = {
    async login() { return { session: session(current), user }; },
    async me(token) { const claims = await accessTokens.verify(token); return active && claims?.sessionId === sessionId ? user : null; },
    async refresh(token) { if (token !== current) { active = false; return null; } current = 'B'.repeat(43); return { session: session(current), user }; },
    async logout() { active = false; }, async logoutAll() { active = false; }
  };
  const authorization = createAuthorization(async token => { const claims = await accessTokens.verify(token); const profile = await auth.me(token); return claims && profile ? { user: profile, roles: ['user'], sessionId: claims.sessionId, expiresAt: claims.expiresAt } : null; }, true);
  const server = createApp(['http://localhost:3000'], { authorization, accessTokens, passwordAuth: auth, secureCookies: true }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const origin = 'http://localhost:3000', root = `http://127.0.0.1:${server.address().port}/api/v1`;
    const csrf = await fetch(`${root}/auth/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0], csrfToken = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: csrfCookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken };
    const post = (path, body, cookies = '') => fetch(`${root}/auth/${path}`, { method: 'POST', headers: { ...headers, Cookie: `${csrfCookie}; ${cookies}` }, body: JSON.stringify(body) });
    const login = await post('login', { identifier: 'person@example.test', password: 'password' });
    const loginCookies = login.headers.getSetCookie();
    const refresh = loginCookies.find(c => c.startsWith('__Host-metalearn-session=')).split(';')[0];
    const access = loginCookies.find(c => c.startsWith('__Host-metalearn-access=')).split(';')[0];
    assert.match(access, /^__Host-metalearn-access=[^.]+\.[^.]+\.[^.]+$/);
    assert.ok(loginCookies.every(c => c.includes('HttpOnly') && c.includes('Secure')));
    assert.equal((await fetch(`${root}/me`, { headers: { Cookie: refresh } })).status, 401);
    assert.equal((await fetch(`${root}/me`, { headers: { Cookie: access } })).status, 200);
    const rotated = await post('refresh', {}, refresh);
    assert.equal(rotated.status, 200);
    const newCookies = rotated.headers.getSetCookie();
    assert.ok(newCookies.some(c => c.startsWith(`__Host-metalearn-session=${'B'.repeat(43)}`)));
    const newAccess = newCookies.find(c => c.startsWith('__Host-metalearn-access=')).split(';')[0];
    assert.equal((await post('refresh', {}, refresh)).status, 401);
    assert.equal((await fetch(`${root}/me`, { headers: { Cookie: newAccess } })).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
