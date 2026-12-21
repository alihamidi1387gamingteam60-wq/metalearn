import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/authorization.js';
import { createProfileWriter } from '../dist/modules/auth/profile-routes.js';

const userId = '11111111-1111-4111-8111-111111111111',
  sessionId = '22222222-2222-4222-8222-222222222222';
test('profile writer binds update to server authenticated user, active account and session', async () => {
  let executed;
  const writer = createProfileWriter({
    async execute(sql, args) {
      executed = { sql, args };
      return [{ affectedRows: 1 }];
    },
  });
  assert.equal(await writer.updateName(userId, sessionId, 'Test Name'), true);
  assert.deepEqual(executed.args, ['Test Name', userId, sessionId]);
  assert.match(executed.sql, /s\.status='active'/);
  assert.match(executed.sql, /u\.account_status='active'/);
  assert.match(executed.sql, /s\.expires_at>CURRENT_TIMESTAMP/);
  const denied = createProfileWriter({
    async execute() {
      return [{ affectedRows: 0 }];
    },
  });
  assert.equal(await denied.updateName(userId, sessionId, 'Test Name'), false);
});
test('profile change requires session, permission and CSRF and cannot target a different account', async () => {
  let signedIn = true,
    roles = ['user'],
    calls = [];
  const authorization = createAuthorization(
    async (token) =>
      token === 'valid' && signedIn
        ? { user: { id: userId }, sessionId, roles, expiresAt: new Date(Date.now() + 60000) }
        : null,
    false,
  );
  const profileWriter = {
    async updateName(...args) {
      calls.push(args);
      return true;
    },
  };
  const app = createApp(['http://localhost:3000'], { authorization, profileWriter });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`,
      origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } }),
      csrfCookie = csrf.headers.get('set-cookie').split(';')[0],
      csrfToken = (await csrf.json()).data.csrfToken;
    const headers = {
      Origin: origin,
      Cookie: `${csrfCookie}; metalearn-access=valid`,
      'X-CSRF-Token': csrfToken,
      'Content-Type': 'application/json',
    };
    const post = (body, h = headers) =>
      fetch(`${base}/profile/update`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post({ displayName: 'Valid Name' }, { ...headers, 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await post({ displayName: 'Valid Name', userId: 'other' })).status, 400);
    assert.equal((await post({ displayName: 'short' })).status, 400);
    assert.equal((await post({ displayName: 'A\u0000valid name' })).status, 400);
    roles = ['admin'];
    assert.equal((await post({ displayName: 'Valid Name' })).status, 403);
    roles = ['user', 'admin'];
    const ok = await post({ displayName: '  Valid Name  ' });
    assert.equal(ok.status, 200);
    assert.deepEqual(calls, [[userId, sessionId, 'Valid Name']]);
    for (const role of ['teacher', 'admin', 'owner']) {
      roles = ['user', role];
      assert.equal((await post({ displayName: 'Another Name' })).status, 200);
    }
    signedIn = false;
    assert.equal((await post({ displayName: 'Valid Name' })).status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
