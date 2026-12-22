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
