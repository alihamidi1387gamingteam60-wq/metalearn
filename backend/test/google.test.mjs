import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createGoogleService, classifyGoogleExchangeError, googleExchangeHttpStatus, googleExchangeEndpoint } from '../dist/modules/auth/services/google-service.js';

const accessTokens = { async issue() { return { token: 'access-token', expiresAt: new Date(Date.now() + 60000) }; }, async verify() { return null; } };

test('Google routes use fixed return targets, host-only cookies and generic failures', async () => {
  const calls = [];
  const service = {
    async start() { return { token: 'T'.repeat(43), url: 'https://accounts.google.com/o/oauth2/v2/auth?state=state' }; },
    async callback(token, state, query) { calls.push([token, state, query.get('code')]); return state === 'good' ? { token: 'session-secret', expiresAt: new Date(Date.now() + 60000) } : null; }
  };
  const server = createApp(['http://localhost:3000'], { accessTokens, secureCookies: true, google: { service, frontendOrigin: 'http://localhost:3000' } }).listen(0, '127.0.0.1');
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

test('Google service binds one-use state and does not link non-Gmail claims or fabricate consent', async () => {
  let flow, pending, consumed = false, id, startedState; const calls = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT subject')) return [pending && pending.tokenHash.equals(args[0]) ? [pending] : [], []];
      if (sql.startsWith('DELETE FROM google_pending_registrations')) pending = null;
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
    if (sql.startsWith('DELETE FROM google_pending_registrations')) return [{ affectedRows: 0 }, []];
    if (sql.startsWith('INSERT INTO google_pending_registrations')) { pending = { tokenHash: args[0], subject: args[1], display_name: args[2], email: args[3], email_verified: args[4] }; return [{ affectedRows: 1 }, []]; }
    throw new Error('Unexpected pool query');
  } };
  const provider = {
    async authorization(state) { startedState = state; return 'https://accounts.google.com/auth'; },
    async exchange(url, state, nonce, verifier) { assert.equal(url.origin, 'http://localhost:4000'); assert.equal(state, startedState); assert.equal(nonce, flow.nonce); assert.equal(verifier, flow.verifier); return { sub: 'google-subject', name: 'Test', email: 'person@example.test', email_verified: true }; }
  };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), provider, 'http://localhost:4000/api/v1/auth/google/callback', undefined);
  const started = await service.start('127.0.0.1');
  const bad = new URLSearchParams({ state: 'A'.repeat(43), code: 'code' });
  assert.equal(await service.callback(started.token, bad.get('state'), bad), null);
  const query = new URLSearchParams({ state: startedState, code: 'code' });
  const result = await service.callback(started.token, startedState, query);
  assert.ok(result.pendingToken);
  assert.equal(calls.some(([sql]) => sql.startsWith('INSERT INTO users')), false);
  assert.equal(await service.complete(result.pendingToken, false), null);
  const session = await service.complete(result.pendingToken, true);
  assert.equal(await service.complete(result.pendingToken, true), null);
  assert.equal(session.userId, id); assert.match(session.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await service.callback(started.token, startedState, query), null);
  assert.equal(calls.some(([sql]) => sql.includes('INSERT INTO user_contacts')), false);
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

test('Google new account requires pending cookie, CSRF, explicit consent and sets session only after completion', async () => {
  let completions = 0;
  const service = {
    async start() { return null; },
    async callback() { return { pendingToken: 'P'.repeat(43) }; },
    async complete(token, accepted) { completions++; assert.equal(token, 'P'.repeat(43)); assert.equal(accepted, true); return { token: 'session-token', expiresAt: new Date(Date.now() + 60000) }; }
  };
  const origin = 'http://localhost:3000';
  const server = createApp([origin], { accessTokens, google: { service, frontendOrigin: origin } }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const cb = await fetch(`${root}/google/callback?state=x&code=y`, { redirect: 'manual' });
    assert.equal(cb.headers.get('location'), `${origin}/google-complete`);
    const pending = cb.headers.getSetCookie().find(value => value.startsWith('metalearn-google-pending='));
    assert.ok(pending); assert.match(pending, /HttpOnly/);
    assert.equal(cb.headers.getSetCookie().some(value => value.startsWith('metalearn-session=')), false);
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0];
    const csrfToken = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, 'Content-Type': 'application/json', Cookie: `${pending.split(';')[0]}; ${csrfCookie}`, 'X-CSRF-Token': csrfToken };
    const denied = await fetch(`${root}/google/complete`, { method: 'POST', headers, body: JSON.stringify({ termsAccepted: false }) });
    assert.equal(denied.status, 400); assert.equal(completions, 0);
    const ok = await fetch(`${root}/google/complete`, { method: 'POST', headers, body: JSON.stringify({ termsAccepted: true }) });
    assert.equal(ok.status, 200); assert.match(ok.headers.get('set-cookie'), /metalearn-session=/); assert.equal(completions, 1);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('only provider-verified Gmail can become an automatic verified contact', async () => {
  const { verifiedGoogleGmail } = await import('../dist/modules/auth/services/google-service.js');
  assert.equal(verifiedGoogleGmail('Person@GMAIL.COM', true), 'person@gmail.com');
  assert.equal(verifiedGoogleGmail('person@gmail.com', 1), 'person@gmail.com');
  assert.equal(verifiedGoogleGmail('person@gmail.com', false), null);
  assert.equal(verifiedGoogleGmail('person@example.test', true), null);
  assert.equal(verifiedGoogleGmail('person@gmail.com.evil.test', true), null);
  assert.equal(verifiedGoogleGmail(null, true), null);
});

test('Google Gmail promotion is limited to its own account and never transfers contacts on conflict', async () => {
  const { attachVerifiedGoogleGmail } = await import('../dist/modules/auth/services/google-service.js');
  let conflict = false, ownContacts = []; const calls = [];
  const connection = { async beginTransaction() {}, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() {}, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT id FROM users')) return [[{ id: 'u' }], []];
    if (sql.startsWith('SELECT id, normalized_value')) return [ownContacts, []];
    if (sql.startsWith('INSERT INTO user_contacts') && conflict) { const e = new Error('duplicate'); e.code = 'ER_DUP_ENTRY'; throw e; }
    return [{ affectedRows: 1 }, []];
  } };
  const pool = { async getConnection() { return connection; } };
  await attachVerifiedGoogleGmail(pool, 'u', 'person@gmail.com', true);
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO user_contacts') && call[1][1] === 'u'));
  calls.length = 0; conflict = true;
  await attachVerifiedGoogleGmail(pool, 'u', 'person@gmail.com', true);
  assert.ok(calls.includes('rollback'));
  calls.length = 0; ownContacts = [{ id: 'own', normalized_value: Buffer.from('different@example.com'), verified_at: new Date() }];
  await attachVerifiedGoogleGmail(pool, 'u', 'person@gmail.com', true);
  assert.equal(calls.some(call => Array.isArray(call) && /^(INSERT|UPDATE) user_contacts/.test(call[0])), false);
  calls.length = 0;
  await attachVerifiedGoogleGmail(pool, 'u', 'person@example.com', true);
  assert.equal(calls.length, 0);
});

test('new Google account stores only authoritative verified Gmail and rejects collisions atomically', async () => {
  let row, conflict = false; const calls = [];
  const db = { async beginTransaction() {}, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() {}, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT subject')) return [[row], []];
    if (sql.startsWith('SELECT u.account_status')) return [[{ account_status: 'active' }], []];
    if (sql.startsWith('INSERT INTO user_contacts') && conflict) { const e = new Error('conflict'); e.code = 'ER_DUP_ENTRY'; throw e; }
    return [{ affectedRows: 1 }, []];
  } };
  const pool = { async getConnection() { return db; } };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), {}, 'http://localhost:4000/api/v1/auth/google/callback');
  row = { subject: Buffer.from('sub'), display_name: 'Google user', email: 'Owner@Gmail.com', email_verified: 1 };
  assert.ok(await service.complete('A'.repeat(43), true));
  const insert = calls.find(call => Array.isArray(call) && call[0].startsWith('INSERT INTO user_contacts'));
  assert.ok(insert); assert.equal(insert[1][2], 'owner@gmail.com'); assert.ok(insert[1][4] instanceof Date);
  calls.length = 0; conflict = true;
  assert.equal(await service.complete('A'.repeat(43), true), null); assert.ok(calls.includes('rollback'));
  assert.equal(calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO auth_sessions')), false);
  calls.length = 0; conflict = false; row.email = 'person@external.example';
  assert.ok(await service.complete('A'.repeat(43), true));
  assert.equal(calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO user_contacts')), false);
});

test('Google callback rejects overlong query and masks provider errors', async () => {
  let calls = 0;
  const service = {
    async start() { return null; },
    async callback() { calls++; throw new Error('private provider details'); },
    async complete() { return null; }
  };
  const server = createApp(['http://localhost:3000'], { accessTokens, google: { service, frontendOrigin: 'http://localhost:3000' } }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const limited = await fetch(`${root}/google`, { redirect: 'manual' });
    assert.equal(limited.status, 303);
    assert.equal(limited.headers.get('location'), 'http://localhost:3000/login?oauth=limited');
    assert.equal(limited.headers.get('referrer-policy'), 'no-referrer');
    const overlong = await fetch(`${root}/google/callback?state=${'x'.repeat(4100)}`, { redirect: 'manual' });
    assert.equal(overlong.status, 303); assert.equal(overlong.headers.get('location'), 'http://localhost:3000/login?oauth=error'); assert.equal(calls, 0);
    const failure = await fetch(`${root}/google/callback?state=test`, { redirect: 'manual' });
    assert.equal(failure.status, 303); assert.equal(failure.headers.get('location'), 'http://localhost:3000/login?oauth=error'); assert.equal(calls, 1);
    assert.doesNotMatch(await failure.text(), /private provider details/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
test('Google callback reports suspended accounts without setting an auth cookie', async () => {
  const { AccountSuspendedError } = await import('../dist/modules/auth/repositories/session-store.js');
  const service={async callback(){throw new AccountSuspendedError()}};
  const server=createApp([],{accessTokens,google:{service,frontendOrigin:'http://localhost:3000'}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const result=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/google/callback?state=x`,{redirect:'manual'});assert.equal(result.status,303);assert.equal(result.headers.get('location'),'http://localhost:3000/login?oauth=suspended');assert.doesNotMatch(result.headers.get('set-cookie')??'',/metalearn-access=/)}finally{await new Promise(r=>server.close(r))}
});

test('Google completion diagnostic distinguishes missing pending state and safe database failure stages', async () => {
  const reports = [];
  let failing, errorCode, pending = true;
  const secret = 'private-token-email-sql-should-not-appear';
  const connection = {
    async beginTransaction() { if (failing === 'begin') throw Object.assign(new Error(secret), { code: errorCode }); },
    async commit() { if (failing === 'commit') throw Object.assign(new Error(secret), { code: errorCode }); },
    async rollback() {}, release() {},
    async execute(sql) {
      const point = sql.startsWith('SELECT subject') ? 'lookup'
        : sql.startsWith('INSERT INTO users') ? 'user'
        : sql.startsWith('INSERT INTO external_identities') ? 'identity'
        : sql.startsWith('INSERT INTO user_role_assignments') ? 'role'
        : sql.startsWith('INSERT INTO user_contacts') ? 'contact'
        : sql.startsWith('DELETE FROM google_pending_registrations') ? 'pending_delete'
        : sql.startsWith('SELECT u.account_status') ? 'session_identity_check'
        : sql.startsWith('INSERT INTO auth_sessions') ? 'session_insert'
        : sql.startsWith('INSERT INTO refresh_tokens') ? 'session_refresh_insert' : '';
      if (point === failing) throw Object.assign(new Error(secret), { code: errorCode });
      if (point === 'lookup') return [pending ? [{ subject: Buffer.from(secret), display_name: secret, email: 'private@gmail.com', email_verified: 1 }] : [], []];
      if (point === 'session_identity_check') return [[{ account_status: 'active' }], []];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { if (failing === 'connection') throw Object.assign(new Error(secret), { code: errorCode }); return connection; } };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), {}, 'http://localhost:4000/api/v1/auth/google/callback', (...args) => reports.push(args));
  assert.equal(await service.complete('', true), null);
  assert.equal(reports.pop()[0], 'complete_invalid_token');
  pending = false;
  assert.equal(await service.complete('T'.repeat(43), true), null);
  assert.equal(reports.pop()[0], 'complete_pending_missing');
  pending = true;
  for (const point of ['connection', 'begin', 'lookup', 'user', 'identity', 'role', 'contact', 'pending_delete', 'session_identity_check', 'session_insert', 'session_refresh_insert', 'commit']) {
    failing = point; errorCode = 'ER_NO_SUCH_TABLE';
    await assert.rejects(service.complete('T'.repeat(43), true));
    assert.deepEqual(reports.pop(), [`complete_${point}`, 'database_missing_table']);
  }
  failing = 'contact'; errorCode = 'ER_DUP_ENTRY';
  assert.equal(await service.complete('T'.repeat(43), true), null);
  assert.deepEqual(reports.pop(), ['complete_contact', 'database_duplicate']);
  failing = 'identity'; errorCode = secret;
  await assert.rejects(service.complete('T'.repeat(43), true));
  assert.deepEqual(reports.pop(), ['complete_identity', 'unclassified']);
  failing = undefined;
  assert.ok(await service.complete('T'.repeat(43), true));
  assert.deepEqual(reports.pop(), ['complete_committed']);
  assert.doesNotMatch(JSON.stringify(reports), /private|token|email|sql/);
});

test('completion cookie failure has generic response and safe optional diagnostic', async () => {
  const reports = [], origin = 'http://localhost:3000';
  const service = { async complete() { return { token: 'private-session', expiresAt: new Date(Date.now() + 60000) }; } };
  const access = { async issue() { throw new Error('private-token'); } };
  const server = createApp([origin], { accessTokens: access, google: { service, frontendOrigin: origin, diagnostic: (...args) => reports.push(args) } }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0], csrfToken = (await csrf.json()).data.csrfToken;
    const response = await fetch(`${root}/google/complete`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: csrfCookie, 'X-CSRF-Token': csrfToken }, body: JSON.stringify({ termsAccepted: true }) });
    assert.equal(response.status, 500); assert.equal((await response.json()).error.code, 'INTERNAL_ERROR');
    assert.deepEqual(reports, [['complete_cookie_issue']]);
    assert.doesNotMatch(JSON.stringify(reports), /private/);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('Google linking requires verified Gmail contact, active account, and nonconflicting identity', async () => {
  const { linkVerifiedGoogleAccount } = await import('../dist/modules/auth/services/google-account-link.js');
  const { DEFAULT_TOKEN_LIFETIMES } = await import('../dist/config/token-lifetimes.js');
  const { AccountSuspendedError } = await import('../dist/modules/auth/repositories/session-store.js');
  let found = true, status = 'active', verified = true, linked = [], subjectOwner = [];
  const writes = [];
  const db = { async execute(sql, args) {
    if (sql.startsWith('SELECT user_id FROM user_contacts')) return [found ? [{ user_id: 'existing' }] : [], []];
    if (sql.startsWith('SELECT account_status FROM users')) return [[{ account_status: status }], []];
    if (sql.startsWith('SELECT verified_at FROM user_contacts')) return [[{ verified_at: verified ? new Date() : null }], []];
    if (sql.startsWith('SELECT user_id, provider_subject FROM external_identities WHERE user_id')) return [linked, []];
    if (sql.startsWith('SELECT user_id, provider_subject FROM external_identities WHERE provider')) return [subjectOwner, []];
    if (sql.startsWith('SELECT u.account_status')) return [[{ account_status: status }], []];
    writes.push([sql, args]); return [{ affectedRows: 1 }, []];
  } };
  const run = () => linkVerifiedGoogleAccount(db, 'test@gmail.com', 'google-sub', new Date(), DEFAULT_TOKEN_LIFETIMES);
  found = false; assert.equal((await run()).kind, 'not_found');
  found = true; verified = false; assert.equal((await run()).kind, 'blocked');
  status = 'suspended'; assert.equal((await run()).kind, 'blocked');
  verified = true; await assert.rejects(run(), AccountSuspendedError);
  status = 'pending'; assert.equal((await run()).kind, 'blocked');
  status = 'active'; linked = [{ user_id: 'existing', provider_subject: Buffer.from('other-sub') }];
  assert.equal((await run()).kind, 'blocked');
  linked = []; subjectOwner = [{ user_id: 'other', provider_subject: Buffer.from('google-sub') }];
  assert.equal((await run()).kind, 'blocked');
  assert.equal(writes.length, 0);
  subjectOwner = []; const result = await run();
  assert.equal(result.kind, 'linked'); assert.equal(result.session.userId, 'existing');
  assert.equal(writes.filter(([sql]) => sql.startsWith('INSERT INTO external_identities')).length, 1);
  assert.equal(writes.some(([sql]) => sql.startsWith('INSERT INTO users')), false);
  assert.equal(writes.some(([sql]) => sql.startsWith('INSERT INTO auth_sessions')), true);
});

test('Google callback signs in an existing verified Gmail but new or non-authoritative email remains onboarding', async () => {
  let flow, subjectLinked = false, contactExists = true, claims, state;
  const operations = [];
  const db = { async beginTransaction() { operations.push('begin'); }, async commit() { operations.push('commit'); }, async rollback() { operations.push('rollback'); }, release() {}, async execute(sql, args) {
    operations.push(sql);
    if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
    if (sql.startsWith('SELECT nonce')) return [[{ nonce: 'nonce', code_verifier: 'verifier' }], []];
    if (sql.startsWith('SELECT user_id FROM user_contacts')) return [contactExists ? [{ user_id: 'existing' }] : [], []];
    if (sql.startsWith('SELECT account_status FROM users')) return [[{ account_status: 'active' }], []];
    if (sql.startsWith('SELECT verified_at FROM user_contacts')) return [[{ verified_at: new Date() }], []];
    if (sql.startsWith('SELECT user_id, provider_subject FROM external_identities')) return [subjectLinked ? [{ user_id: 'existing', provider_subject: Buffer.from('sub') }] : [], []];
    if (sql.startsWith('INSERT INTO external_identities')) subjectLinked = true;
    if (sql.startsWith('SELECT u.account_status')) return [[{ account_status: 'active' }], []];
    return [{ affectedRows: 1 }, []];
  } };
  const pool = { async getConnection() { return db; }, async execute(sql, args) {
    operations.push(sql);
    if (sql.startsWith('INSERT INTO google_oauth_flows')) { flow = true; return [{ affectedRows: 1 }, []]; }
    if (sql.startsWith('SELECT user_id FROM external_identities')) return [subjectLinked ? [{ user_id: 'existing' }] : [], []];
    return [{ affectedRows: 1 }, []];
  } };
  const provider = { async authorization(value) { state = value; return 'https://accounts.google.com'; }, async exchange() { return claims; } };
  const service = createGoogleService(pool, Buffer.alloc(32, 1), provider, 'http://localhost:4000/api/v1/auth/google/callback');
  async function run() { const started = await service.start('ip'); assert.ok(flow); return service.callback(started.token, state, new URLSearchParams({ state, code: 'example' })); }
  claims = { sub: 'sub', email: 'PERSON@GMAIL.COM', email_verified: true };
  const existing = await run(); assert.equal(existing.userId, 'existing'); assert.equal(subjectLinked, true);
  assert.ok(operations.includes('commit')); assert.equal(operations.some(sql => sql.startsWith('INSERT INTO users')), false);
  subjectLinked = false; contactExists = false; const newAccount = await run(); assert.ok(newAccount.pendingToken);
  contactExists = true; claims = { sub: 'sub', email: 'person@gmail.com', email_verified: false };
  const unverifiedGoogle = await run(); assert.ok(unverifiedGoogle.pendingToken); assert.equal(subjectLinked, false);
  claims = { sub: 'sub', email: 'person@example.test', email_verified: true };
  assert.ok((await run()).pendingToken); assert.equal(subjectLinked, false);
});

test('Google completion rechecks a newly matching verified contact and links without creating another account', async () => {
  const operations = []; let failSession = false;
  const db = { async beginTransaction() { operations.push('begin'); }, async commit() { operations.push('commit'); }, async rollback() { operations.push('rollback'); }, release() {}, async execute(sql) {
    operations.push(sql);
    if (sql.startsWith('SELECT subject')) return [[{ subject: Buffer.from('sub'), display_name: 'Name', email: 'person@gmail.com', email_verified: 1 }], []];
    if (sql.startsWith('SELECT user_id FROM user_contacts')) return [[{ user_id: 'existing' }], []];
    if (sql.startsWith('SELECT account_status FROM users')) return [[{ account_status: 'active' }], []];
    if (sql.startsWith('SELECT verified_at FROM user_contacts')) return [[{ verified_at: new Date() }], []];
    if (sql.startsWith('SELECT user_id, provider_subject FROM external_identities')) return [[], []];
    if (sql.startsWith('SELECT u.account_status')) return [[{ account_status: 'active' }], []];
    if (sql.startsWith('INSERT INTO auth_sessions') && failSession) throw new Error('session insertion failed');
    return [{ affectedRows: 1 }, []];
  } };
  const service = createGoogleService({ async getConnection() { return db; } }, Buffer.alloc(32, 1), {}, 'http://localhost:4000/api/v1/auth/google/callback');
  const session = await service.complete('T'.repeat(43), true);
  assert.equal(session.userId, 'existing'); assert.ok(operations.includes('commit'));
  assert.ok(operations.some(sql => sql.startsWith('DELETE FROM google_pending_registrations')));
  assert.equal(operations.some(sql => sql.startsWith('INSERT INTO users')), false);
  operations.length = 0; failSession = true;
  await assert.rejects(service.complete('T'.repeat(43), true));
  assert.ok(operations.includes('rollback')); assert.equal(operations.includes('commit'), false);
});
