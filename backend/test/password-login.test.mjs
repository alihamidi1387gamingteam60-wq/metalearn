import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordAuth } from '../dist/modules/auth/services/password-login.js';
import argon2 from 'argon2';

async function fixture({ found = true, proofMatches = true } = {}) {
  // Existing passwords remain usable even if they predate the new composition policy.
  const hash = await argon2.hash('correct long password', { type: argon2.argon2id });
  const calls = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() { calls.push('release'); },
    async execute(sql, values) {
      calls.push([sql, values]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT account_status')) return [[{ account_status: 'active' }], []];
      if (sql.startsWith('SELECT p.password_hash')) return [[{ password_hash: proofMatches ? hash : 'changed' }], []];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = {
    async getConnection() { return connection; },
    async execute(sql, values) {
      calls.push([sql, values]);
      if (sql.startsWith('SELECT p.user_id')) return [found ? [{ user_id: 'u', contact_id: 'c', password_hash: hash }] : [], []];
      if (sql.startsWith('SELECT u.id')) return [[{ id: 'u', display_name: 'User' }], []];
      throw new Error('Unexpected query');
    }
  };
  return { calls, auth: await createPasswordAuth(pool, Buffer.alloc(32, 8)) };
}
test('password login normalizes contact and creates session only after rechecking proof', async () => {
  const { calls, auth } = await fixture();
  const result = await auth.login('USER@example.test', 'correct long password', '127.0.0.1');
  assert.equal(result?.user.id, 'u');
  const query = calls.find(x => Array.isArray(x) && x[0].startsWith('SELECT p.user_id'));
  assert.equal(query[1][1].toString(), 'user@example.test');
  assert.ok(calls.some(x => Array.isArray(x) && x[0].startsWith('SELECT p.password_hash') && x[0].includes('FOR UPDATE')));
});
test('wrong credentials, missing user and a concurrently changed password do not issue a session', async () => {
  for (const [fixtureOptions, password] of [[{}, 'wrong'], [{ found: false }, 'correct long password'], [{ proofMatches: false }, 'correct long password']]) {
    const { calls, auth } = await fixture(fixtureOptions);
    assert.equal(await auth.login('user@example.test', password, '127.0.0.1'), null);
    assert.equal(calls.some(x => Array.isArray(x) && x[0].startsWith('INSERT INTO auth_sessions')), false);
  }
});
