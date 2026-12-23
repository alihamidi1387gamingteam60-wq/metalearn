import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordChange } from '../dist/modules/auth/services/password-change.js';
import { hashPassword, verifyPassword } from '../dist/modules/auth/support/password.js';

const oldPassword='Old password 1234X', newPassword='New password 1234X', token='x'.repeat(43), user='u', session='s';
function fixture(hash, {stale=false, failAt=''}={}) {
  const calls=[];
  const connection={async beginTransaction(){},async commit(){calls.push('commit')},async rollback(){calls.push('rollback')},release(){},async execute(sql,args){calls.push([sql,args]);
    if (sql.startsWith('SELECT attempts')) return [[{attempts:1}],[]];
    if (sql.startsWith('SELECT id FROM users')) return [[{id:user}],[]];
    if (sql.startsWith('SELECT password_hash')) return [[{password_hash:stale?'changed':hash}],[]];
    if (sql.startsWith('SELECT s.id')) return [[{id:session}],[]];
    if (failAt && sql.includes(failAt)) throw new Error('injected failure');
    return [{affectedRows:1},[]];
  }};
  const pool={async execute(sql,args){calls.push([sql,args]);return [[{password_hash:hash}],[]]},async getConnection(){return connection}};
  return {service:createPasswordChange(pool,Buffer.alloc(32,7)),calls};
}
test('password change verifies proof, rotates the session and revokes old credentials atomically', async () => {
  const hash=await hashPassword(oldPassword), {service,calls}=fixture(hash);
  assert.equal(await service.change(user,session,token,'incorrect',newPassword,'ip'),null);
  assert.equal(calls.some(x=>Array.isArray(x)&&x[0].startsWith('UPDATE password_credentials')),false);
  const result=await service.change(user,session,token,oldPassword,newPassword,'ip');
  assert.equal(result.userId,user);assert.notEqual(result.sessionId,session);assert.match(result.token,/^[A-Za-z0-9_-]{43}$/);
  const update=calls.find(x=>Array.isArray(x)&&x[0].startsWith('UPDATE password_credentials'));assert.ok(await verifyPassword(update[1][0],newPassword));
  assert.ok(calls.some(x=>Array.isArray(x)&&x[0].startsWith('UPDATE refresh_tokens r JOIN')));
  assert.ok(calls.some(x=>Array.isArray(x)&&x[0].startsWith('INSERT INTO security_notifications')));
  assert.equal(calls.at(-1),'commit');
});
test('stale credentials and transaction failures do not commit password changes', async () => {
  const hash=await hashPassword(oldPassword), stale=fixture(hash,{stale:true});
  assert.equal(await stale.service.change(user,session,token,oldPassword,newPassword,'ip'),null);
  assert.equal(stale.calls.at(-1),'rollback');
  const failed=fixture(hash,{failAt:'INSERT INTO security_notifications'});
  await assert.rejects(failed.service.change(user,session,token,oldPassword,newPassword,'ip'));
  assert.equal(failed.calls.at(-1),'rollback');
});

function initialFixture({ existing = false, google = true, active = true, validSession = true, rateLimited = false, failAt = '' } = {}) {
  const calls = [];
  const connection = { async beginTransaction() {}, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() {}, async execute(sql, args) {
    calls.push([sql, args]);
    if (sql.startsWith('SELECT attempts')) return [[{ attempts: rateLimited ? 100 : 1 }], []];
    if (sql.startsWith('SELECT id FROM users')) return [active ? [{ id: user }] : [], []];
    if (sql.startsWith('SELECT password_hash')) return [existing ? [{ password_hash: 'existing-hash' }] : [], []];
    if (sql.startsWith('SELECT id FROM external_identities')) return [google ? [{ id: 'google-id' }] : [], []];
    if (sql.startsWith('SELECT s.id')) return [validSession ? [{ id: session }] : [], []];
    if (failAt && sql.includes(failAt)) throw new Error('injected');
    return [{ affectedRows: 1 }, []];
  } };
  const pool = { async getConnection() { return connection; }, async execute(sql) {
    if (sql.startsWith('SELECT password_hash')) return [existing ? [{ password_hash: 'existing-hash' }] : [], []];
    if (sql.startsWith('SELECT id FROM external_identities')) return [google ? [{ id: 'google-id' }] : [], []];
    throw new Error('unexpected query');
  } };
  return { service: createPasswordChange(pool, Buffer.alloc(32, 7)), calls };
}

test('Google account sets first password, rotates sessions and records a notice atomically', async () => {
  const { service, calls } = initialFixture();
  assert.equal(await service.hasPassword(user), false); assert.equal(await service.canSetPassword(user), true);
  const result = await service.setInitial(user, session, token, newPassword, 'ip');
  assert.equal(result.userId, user); assert.notEqual(result.sessionId, session);
  const insertion = calls.find(call => Array.isArray(call) && call[0].startsWith('INSERT INTO password_credentials'));
  assert.ok(await verifyPassword(insertion[1][2], newPassword));
  assert.equal(JSON.stringify(calls).includes(newPassword), false);
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('UPDATE auth_sessions SET status')));
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('UPDATE password_reset_grants')));
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO security_notifications')));
  assert.equal(calls.at(-1), 'commit');
});

test('first password cannot overwrite existing credentials or use an invalid account or session', async () => {
  for (const options of [{ existing: true }, { google: false }, { active: false }, { validSession: false }]) {
    const { service, calls } = initialFixture(options);
    assert.equal(await service.setInitial(user, session, token, newPassword, 'ip'), null);
    assert.ok(calls.includes('rollback'));
    assert.equal(calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO password_credentials')), false);
  }
  const limited = initialFixture({ rateLimited: true }); assert.equal(await limited.service.setInitial(user, session, token, newPassword, 'ip'), null);
  assert.equal(limited.calls.some(call => Array.isArray(call) && call[0].startsWith('INSERT INTO password_credentials')), false);
  const short = initialFixture(); assert.equal(await short.service.setInitial(user, session, token, 'weak', 'ip'), null);
  assert.equal(short.calls.length, 0);
  const failure = initialFixture({ failAt: 'INSERT INTO security_notifications' });
  await assert.rejects(failure.service.setInitial(user, session, token, newPassword, 'ip'));
  assert.equal(failure.calls.at(-1), 'rollback');
});
