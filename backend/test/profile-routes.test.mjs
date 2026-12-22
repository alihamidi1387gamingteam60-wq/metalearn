import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { createProfileWriter } from '../dist/modules/auth/repositories/profile-writer.js';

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

test('avatar selection enforces session, CSRF, allowlist and account ownership', async () => {
  let active = true, roles = ['user'], calls = [];
  const authorization = createAuthorization(async token => token === 'valid' && active
    ? { user: { id: userId }, sessionId, roles, expiresAt: new Date(Date.now() + 60000) } : null, false);
  const profileWriter = { updateName: async () => true, updateAvatar: async (...args) => { calls.push(args); return true; } };
  const app = createApp(['http://localhost:3000'], { authorization, profileWriter });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const headers = { Origin: origin, Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token': (await csrf.json()).data.csrfToken, 'Content-Type': 'application/json' };
    const post = (body, h = headers) => fetch(`${base}/profile/avatar`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post({ avatarId: 1 }, { ...headers, 'X-CSRF-Token': 'bad' })).status, 403);
    for (const body of [{avatarId: 0}, {avatarId: 9}, {avatarId: '1'}, {avatarId: 1.5}, {avatarId: 1, userId: 'other'}, {}]) assert.equal((await post(body)).status, 400);
    roles = ['admin']; assert.equal((await post({avatarId: 1})).status, 403);
    roles = ['user', 'owner'];
    for (let id = 1; id <= 8; id++) assert.equal((await post({avatarId: id})).status, 200);
    assert.deepEqual(calls, Array.from({length: 8}, (_, i) => [userId, sessionId, i + 1]));
    active = false; assert.equal((await post({avatarId: 1})).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('avatar writer binds updates to active account and session', async () => {
  let query;
  const writer = createProfileWriter({ async execute(sql, args) { query = {sql, args}; return [{affectedRows: 1}]; } });
  assert.equal(await writer.updateAvatar(userId, sessionId, 8), true);
  assert.deepEqual(query.args, [8, userId, sessionId]);
  assert.match(query.sql, /s\.status='active'/);
  assert.match(query.sql, /u\.account_status='active'/);
  assert.match(query.sql, /s\.expires_at>CURRENT_TIMESTAMP/);
  const denied = createProfileWriter({async execute() {return [{affectedRows: 0}];}});
  assert.equal(await denied.updateAvatar(userId, sessionId, 1), false);
});

test('combined profile settings validate and write changed fields atomically for the authenticated session', async () => {
  let active = true, roles = ['user'], calls = [];
  const authorization = createAuthorization(async token => token === 'valid' && active
    ? { user: { id: userId }, sessionId, roles, expiresAt: new Date(Date.now() + 60000) } : null, false);
  const writer = { updateProfile: async (...args) => { calls.push(args); return true; } };
  const app = createApp(['http://localhost:3000'], { authorization, profileWriter: writer });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const headers = { Origin: origin, Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token': (await csrf.json()).data.csrfToken, 'Content-Type': 'application/json' };
    const post = (body, h = headers) => fetch(`${base}/profile/settings`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    assert.equal((await post({displayName: 'Valid Name'}, {...headers, 'X-CSRF-Token': 'bad'})).status, 403);
    for (const body of [{}, {displayName: 'bad'}, {avatarId: 9}, {avatarId: '1'}, {avatarId: 2, userId: 'other'}, {displayName:'Bad\u0000name'}]) assert.equal((await post(body)).status, 400);
    roles = ['admin']; assert.equal((await post({avatarId: 1})).status, 403);
    roles = ['user'];
    for (const body of [{displayName:'  Valid Name  '}, {avatarId: 2}, {displayName:'Another Name', avatarId: 4}]) assert.equal((await post(body)).status, 200);
    assert.deepEqual(calls, [[userId, sessionId, {displayName: 'Valid Name'}], [userId, sessionId, {avatarId: 2}], [userId, sessionId, {displayName:'Another Name', avatarId: 4}]]);
    active = false; assert.equal((await post({avatarId: 1})).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('combined writer updates only requested columns in one authorized query', async () => {
  const queries = [];
  const writer = createProfileWriter({ async execute(sql, args) { queries.push({sql, args}); return [{affectedRows: 1}]; } });
  assert.equal(await writer.updateProfile(userId, sessionId, {displayName: 'Valid Name', avatarId: 4}), true);
  assert.equal(queries.length, 1);
  assert.deepEqual(queries[0].args, ['Valid Name', 4, userId, sessionId]);
  assert.match(queries[0].sql, /u\.display_name=\?, u\.avatar_id=\?, u\.avatar_photo_key=NULL/);
  assert.match(queries[0].sql, /s\.status='active'/);
  assert.match(queries[0].sql, /u\.account_status='active'/);
  await writer.updateProfile(userId, sessionId, {displayName: 'Another Name'});
  assert.doesNotMatch(queries[1].sql, /avatar/);
  assert.equal(await writer.updateProfile(userId, sessionId, {}), false);
});
