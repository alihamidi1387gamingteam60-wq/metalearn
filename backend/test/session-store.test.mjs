import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issueSession, rotateSession, revokeSession, revokeAllSessions, readSession } from '../dist/modules/auth/repositories/session-store.js';

const now = new Date('2026-01-01T00:00:00Z');
const token = 'A'.repeat(43);
function fixture(rowOverrides = {}) {
  const row = { id: 'token-id', session_id: 'session-id', family_id: 'family-id', user_id: 'user-id', consumed_at: null, revoked_at: null, token_expires_at: new Date(now.getTime() + 100000), session_status: 'active', session_expires_at: new Date(now.getTime() + 100000), session_last_seen_at: new Date(now), account_status: 'active', ...rowOverrides };
  const calls = [];
  const connection = { async beginTransaction() { calls.push('begin'); }, async execute(sql, params) { calls.push([sql, params]); if (sql.startsWith('SELECT r.id')) return [[row], []]; if (sql.startsWith('SELECT account_status')) return [[{ account_status: row.account_status }], []]; if (sql.startsWith('SELECT p.password_hash')) return [[{ password_hash: 'hash' }], []]; return [{ affectedRows: 1 }, []]; }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); } };
  return { calls, pool: { async getConnection() { return connection; } } };
}
test('issues a random session and stores only a hash', async () => {
  const { calls, pool } = fixture();
  const result = await issueSession(pool, 'user-id', now, { contactId: 'contact-id', passwordHash: 'hash' });
  assert.match(result.token, /^[A-Za-z0-9_-]{43}$/);
  const insert = calls.find(c => Array.isArray(c) && c[0].startsWith('INSERT INTO refresh_tokens'));
  assert.equal(Buffer.isBuffer(insert[1][3]), true); assert.equal(insert[1][3].length, 32);
  assert.notEqual(insert[1][3].toString(), result.token);
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('rotates a valid token inside one transaction', async () => {
  const { calls, pool } = fixture();
  const result = await rotateSession(pool, token, now);
  assert.ok(result); assert.notEqual(result.token, token);
  assert.match(calls[1][0], /FOR UPDATE/);
  assert.ok(calls.some(c => Array.isArray(c) && c[0].startsWith('UPDATE refresh_tokens SET consumed_at')));
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});
test('replay revokes the family, expired tokens do not rotate', async () => {
  const replay = fixture({ consumed_at: now });
  assert.equal(await rotateSession(replay.pool, token, now), null);
  assert.ok(replay.calls.some(c => Array.isArray(c) && c[0].includes('WHERE family_id = ?')));
  const expired = fixture({ token_expires_at: now });
  assert.equal(await rotateSession(expired.pool, token, now), null);
  assert.equal(expired.calls.some(c => Array.isArray(c) && c[0].startsWith('INSERT INTO refresh_tokens')), false);
});
test('revocation is idempotent for malformed tokens', async () => {
  const { calls, pool } = fixture();
  await revokeSession(pool, 'bad', now); assert.equal(calls.length, 0);
  await revokeSession(pool, token, now); assert.deepEqual(calls.slice(-2), ['commit', 'release']);
});

test('logout-all revokes only the current valid account sessions', async () => {
  const { calls, pool } = fixture();
  await revokeAllSessions(pool, token, now);
  const query = calls.find(c => Array.isArray(c) && c[0].startsWith('UPDATE refresh_tokens r JOIN'));
  assert.equal(query[1][1], 'user-id');
  assert.deepEqual(calls.slice(-2), ['commit', 'release']);
  const replay = fixture({ consumed_at: now });
  await revokeAllSessions(replay.pool, token, now);
  assert.equal(replay.calls.some(c => Array.isArray(c) && c[0].startsWith('UPDATE')), false);
});

test('session profile returns only the authenticated user and contact verification state', async () => {
  const token = 'C'.repeat(43);
  const pool = { async execute(sql, args) { assert.match(sql, /r\.token_hash = \?/); assert.match(sql, /DATE_FORMAT\(u\.created_at/); assert.equal(Buffer.isBuffer(args[0]), true); return [[{ id: 'u', display_name: 'User', created_at: '2026-12-20T20:29:00.123000', avatar_id: 3, email: 'person@example.test', phone: null, email_verified: 0, phone_verified: null }], []]; } };
  const user = await readSession(pool, token, now);
  assert.deepEqual(user, { createdAt: '2026-12-20T20:29:00.123000', id: 'u', displayName: 'User', avatarId: 3, avatarPhotoKey: null, email: 'person@example.test', phone: null, emailVerified: false, phoneVerified: false });
});

test('access session includes the account creation wall-clock value', async () => {
  const { readAccessSession } = await import('../dist/modules/auth/repositories/session-store.js');
  const createdAt = '2026-12-20T20:29:00.123000';
  const pool = { async execute(sql) { assert.match(sql, /DATE_FORMAT\(u\.created_at/); return [[{ id:'u', display_name:'User', created_at:createdAt }], []]; } };
  assert.equal((await readAccessSession(pool, 's', 'u', now)).createdAt, createdAt);
});

test('access session lookup binds subject and active server session', async () => {
  const { readAccessSession } = await import('../dist/modules/auth/repositories/session-store.js');
  let query, params;
  const pool = { async execute(sql, args) { query = sql; params = args; return [[], []]; } };
  assert.equal(await readAccessSession(pool, 's', 'u', now), null);
  assert.match(query, /s\.status = 'active'/);
  assert.match(query, /u\.account_status = 'active'/);
  assert.deepEqual(params, ['s', 'u', now]);
});


test('inactive refresh family expires and is revoked', async () => {
  const { calls, pool } = fixture({ session_last_seen_at: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) });
  assert.equal(await rotateSession(pool, token, now), null);
  assert.ok(calls.some(c => Array.isArray(c) && c[0].includes('WHERE family_id = ?')));
  assert.equal(calls.some(c => Array.isArray(c) && c[0].startsWith('INSERT INTO refresh_tokens')), false);
});

test('configured session and idle lifetimes apply to password, Google and registration', async () => {
  const { issueGoogleSession, issueVerifiedPhoneSession } = await import('../dist/modules/auth/repositories/session-store.js');
  const lifetimes = { accessSeconds: 10, sessionSeconds: 120, refreshIdleSeconds: 30 };
  for (const issue of [
    (pool) => issueSession(pool, 'user-id', now, { contactId: 'contact-id', passwordHash: 'hash' }, lifetimes),
    (pool) => issueGoogleSession(pool, 'user-id', 'subject', now, lifetimes),
    (pool) => issueVerifiedPhoneSession(pool, 'user-id', 'contact-id', now, lifetimes)
  ]) {
    const calls = [];
    const connection = { async beginTransaction() {}, async commit() {}, async rollback() {}, release() {}, async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT account_status') || sql.startsWith('SELECT u.account_status')) return [[{ account_status: 'active' }], []];
      if (sql.startsWith('SELECT p.password_hash')) return [[{ password_hash: 'hash' }], []];
      return [{ affectedRows: 1 }, []];
    } };
    const result = await issue({ async getConnection() { return connection; } });
    assert.equal(result.expiresAt.getTime(), now.getTime() + 120000);
    assert.equal(calls.find(([sql]) => sql.startsWith('INSERT INTO refresh_tokens'))[1][4].getTime(), now.getTime() + 120000);
  }
  const valid = fixture({ session_last_seen_at: new Date(now.getTime() - 29000) });
  assert.ok(await rotateSession(valid.pool, token, now, lifetimes));
  const expired = fixture({ session_last_seen_at: new Date(now.getTime() - 30000) });
  assert.equal(await rotateSession(expired.pool, token, now, lifetimes), null);
  assert.ok(expired.calls.some(c => Array.isArray(c) && c[0].includes('WHERE family_id = ?')));
});
