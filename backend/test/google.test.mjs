import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createGoogleService, classifyGoogleExchangeError, googleExchangeHttpStatus, googleExchangeEndpoint } from '../dist/modules/auth/google-service.js';

test('Google routes use fixed return targets, host-only cookies and generic failures', async () => {
  const calls = [];
  const service = {
    async start() { return { token: 'T'.repeat(43), url: 'https://accounts.google.com/o/oauth2/v2/auth?state=state' }; },
    async callback(token, state, query) { calls.push([token, state, query.get('code')]); return state === 'good' ? { token: 'session-secret', expiresAt: new Date(Date.now() + 60000) } : null; }
  };
  const server = createApp(['http://localhost:3000'], { secureCookies: true, google: { service, frontendOrigin: 'http://localhost:3000' } }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const start = await fetch(`${root}/google?return=https://evil.example`, { redirect: 'manual' });
    assert.equal(start.status, 302); assert.match(start.headers.get('location'), /^https:\/\/accounts\.google\.com/);
    const cookie = start.headers.get('set-cookie'); assert.match(cookie, /^__Host-metalearn-google=/); assert.match(cookie, /HttpOnly/);
    const callback = await fetch(`${root}/google/callback?state=good&code=test`, { redirect: 'manual', headers: { Cookie: cookie.split(';')[0] } });
    assert.equal(callback.status, 303); assert.equal(callback.headers.get('location'), 'http://localhost:3000/');
    assert.match(callback.headers.get('set-cookie'), /__Host-metalearn-session=/);
    assert.equal(callback.headers.get('referrer-policy'), 'no-referrer');
    assert.deepEqual(calls[0], ['T'.repeat(43), 'good', 'test']);
    const fail = await fetch(`${root}/google/callback?state=bad&code=test`, { redirect: 'manual', headers: { Cookie: cookie.split(';')[0] } });
    assert.equal(fail.headers.get('location'), 'http://localhost:3000/login?oauth=error');
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('Google service binds one-use state and does not link equal email or fabricate consent', async () => {
  let flow, consumed = false, id, startedState; const calls = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT nonce')) return [!consumed && flow?.tokenHash.equals(args[0]) && flow?.stateHash.equals(args[1]) ? [{ nonce: flow.nonce, code_verifier: flow.verifier }] : [], []];
      if (sql.startsWith('UPDATE google_oauth_flows')) consumed = true;
      if (sql.startsWith('INSERT INTO users')) id = args[0];
      if (sql.startsWith('SELECT u.account_status')) return [[{ account_status: 'active' }], []];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('INSERT INTO google_oauth_flows')) { flow = { tokenHash: args[0], stateHash: args[1], nonce: args[2], verifier: args[3] }; return [{ affectedRows: 1 }, []]; }
    if (sql.startsWith('SELECT user_id FROM external_identities')) return [[], []];
    throw new Error('Unexpected pool query');
  } };
  const provider = {
    async authorization(state) { startedState = state; return 'https://accounts.google.com/auth'; },
    async exchange(url, state, nonce, verifier) { assert.equal(url.origin, 'http://localhost:4000'); assert.equal(state, startedState); assert.equal(nonce, flow.nonce); assert.equal(verifier, flow.verifier); return { sub: 'google-subject', name: 'Test', email: 'person@example.test', email_verified: true }; }
  };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), provider, 'http://localhost:4000/api/v1/auth/google/callback');
  const started = await service.start('127.0.0.1');
  const bad = new URLSearchParams({ state: 'A'.repeat(43), code: 'code' });
  assert.equal(await service.callback(started.token, bad.get('state'), bad), null);
  const query = new URLSearchParams({ state: startedState, code: 'code' });
  const session = await service.callback(started.token, startedState, query);
  assert.equal(session.userId, id); assert.match(session.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await service.callback(started.token, startedState, query), null);
  assert.equal(calls.some(([sql]) => sql.includes('INSERT INTO user_contacts')), false);
  assert.equal(calls.some(([sql]) => sql.includes('INSERT INTO user_consents')), false);
});

test('Google diagnostics expose only fixed stages and never callback secrets', async () => {
  const diagnostics = [];
  const connection = { async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql) { if (sql.startsWith('SELECT nonce')) return [[{ nonce: 'private nonce', code_verifier: 'private verifier' }], []]; return [{ affectedRows: 1 }, []]; } };
  const pool = { async getConnection() { return connection; } };
  const provider = { async exchange() { throw new Error('private provider response'); } };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), provider, 'http://localhost:4000/api/v1/auth/google/callback', reason => diagnostics.push(reason));
  const state = 'S'.repeat(43), token = 'T'.repeat(43), query = new URLSearchParams({ state, code: 'private-code' });
  assert.equal(await service.callback('', state, query), null);
  await assert.rejects(service.callback(token, state, query));
  assert.deepEqual(diagnostics, ['missing_flow_cookie', 'token_exchange']);
  assert.equal(JSON.stringify(diagnostics).includes('private'), false);
});

test('Google exchange classifier uses only allowlisted safe codes', () => {
  assert.equal(classifyGoogleExchangeError({ code: 'OAUTH_JWT_TIMESTAMP_CHECK_FAILED', message: 'private' }), 'token_time_invalid');
  assert.equal(classifyGoogleExchangeError({ cause: { code: 'ENOTFOUND', message: 'private' } }), 'network_dns');
  assert.equal(classifyGoogleExchangeError({ code: 'user-provided-secret', message: 'private' }), 'unclassified');
});

test('Google exchange diagnostic extracts only HTTP status, never response contents', () => {
  const response = new Response('private body', { status: 403, headers: { 'X-Private': 'secret' } });
  assert.equal(googleExchangeHttpStatus(new Error('private', { cause: response })), 403);
  assert.equal(googleExchangeHttpStatus({ cause: { response } }), 403);
  assert.equal(googleExchangeHttpStatus({ status: 999, message: 'private' }), undefined);
});

test('Google diagnostic labels only fixed endpoints without leaking URLs', () => {
  const keys = new Response('', { status: 403 });
  Object.defineProperty(keys, 'url', { value: 'https://www.googleapis.com/oauth2/v3/certs?private=secret' });
  assert.equal(googleExchangeEndpoint({ cause: keys }), 'google_keys');
  const token = new Response('', { status: 403 });
  Object.defineProperty(token, 'url', { value: 'https://oauth2.googleapis.com/token' });
  assert.equal(googleExchangeEndpoint({ response: token }), 'google_token');
  const other = new Response('', { status: 403 });
  Object.defineProperty(other, 'url', { value: 'https://private.example/path?token=secret' });
  assert.equal(googleExchangeEndpoint({ cause: other }), 'other_endpoint');
  assert.equal(googleExchangeEndpoint({}), 'unknown_endpoint');
});
