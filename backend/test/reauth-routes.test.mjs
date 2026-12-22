import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

test('reauth requires CSRF and an authenticated account; only the same account gets new cookies', async () => {
  const user = { id:'user-1', displayName:'Test' }, expiresAt = new Date(Date.now() + 600000);
  let result = null, revoked = [];
  const authorization = createAuthorization(async token => token === 'valid' ? { user, sessionId:'session-1', roles:['user'], expiresAt } : null, false);
  const passwordAuth = { async login() { return result; }, async logout(token) { revoked.push(token); } };
  const accessTokens = { async issue() { return { token:'new-access', expiresAt }; } };
  const server = createApp(['http://localhost:3000'], { authorization, passwordAuth, accessTokens }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const csrf = await fetch(`${base}/csrf`, {headers:{Origin:'http://localhost:3000'}});
    const headers = {Origin:'http://localhost:3000', Cookie:`${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token':(await csrf.json()).data.csrfToken, 'Content-Type':'application/json'};
    const post = h => fetch(`${base}/reauth`, {method:'POST', headers:h, body:JSON.stringify({identifier:'test@example.test', password:'password'})});
    assert.equal((await post({...headers, 'X-CSRF-Token':'wrong'})).status, 403);
    assert.equal((await post({...headers, Cookie:headers.Cookie.replace('metalearn-access=valid','metalearn-access=invalid')})).status, 401);
    assert.equal((await post(headers)).status, 401);
    result = {user:{id:'other'}, session:{token:'wrong-user-token', userId:'other', sessionId:'new', expiresAt}};
    let response = await post(headers); assert.equal(response.status, 401); assert.equal(response.headers.get('set-cookie'), null); assert.deepEqual(revoked, ['wrong-user-token']);
    result = {user, session:{token:'new-refresh', userId:user.id, sessionId:'new', expiresAt}};
    response = await post(headers); assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie'), /metalearn-access=new-access/); assert.equal((await response.json()).data.user.id, user.id);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
