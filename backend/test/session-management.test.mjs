import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionManagement } from '../dist/modules/auth/services/session-management.js';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

const user='11111111-1111-4111-8111-111111111111', current='22222222-2222-4222-8222-222222222222', other='33333333-3333-4333-8333-333333333333';
test('revocation is scoped to the account and cannot revoke the current session', async () => {
  const calls=[]; let rows=[{id:current},{id:other}];
  const connection={async beginTransaction(){calls.push('begin')},async commit(){calls.push('commit')},async rollback(){calls.push('rollback')},release(){},async execute(sql,args){calls.push([sql,args]);return sql.startsWith('SELECT')?[rows,[]]:[{affectedRows:1},[]]}};
  const pool={async getConnection(){return connection}}; const service=createSessionManagement(pool);
  assert.equal(await service.revoke(user,current,current),'current'); assert.deepEqual(calls,[]);
  assert.equal(await service.revoke(user,current,'44444444-4444-4444-8444-444444444444'),'not_found');
  assert.ok(calls.includes('rollback')); calls.length=0;
  assert.equal(await service.revoke(user,current,null),'ok');
  const updates=calls.filter(x=>Array.isArray(x)&&x[0].startsWith('UPDATE'));
  assert.equal(updates.length,2); assert.ok(updates.every(x=>x[1].includes(other))); assert.ok(updates.every(x=>!x[1].includes(current) || x[0].includes('id <> ?')));
  rows=[{id:other}];calls.length=0;assert.equal(await service.revoke(user,current,other),'unauthorized');assert.ok(calls.includes('rollback'));
});

test('session endpoints require the authenticated principal and csrf', async () => {
  const calls=[];const service={async list(...args){calls.push(args);return []},async revoke(...args){calls.push(args);return args[2]===current?'current':'ok'}};
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id:user},sessionId:current,roles:['user'],expiresAt:new Date(Date.now()+60000)}:null,false);
  const server=createApp(['http://localhost:3000'],{authorization,sessionManagement:service}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const base=`http://127.0.0.1:${server.address().port}/api/v1/auth`, origin='http://localhost:3000';
    const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}), cookie=csrf.headers.get('set-cookie').split(';')[0], token=(await csrf.json()).data.csrfToken;
    const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'};
    assert.equal((await fetch(`${base}/security/sessions`)).status,401);
    assert.equal((await fetch(`${base}/security/sessions`,{headers})).status,200);assert.deepEqual(calls[0],[user,current]);
    const post=(body,h=headers)=>fetch(`${base}/security/sessions/revoke`,{method:'POST',headers:h,body:JSON.stringify(body)});
    assert.equal((await post({sessionId:other},{...headers,'X-CSRF-Token':'invalid'})).status,403);
    assert.equal((await post({sessionId:other,userId:'other'})).status,400);
    assert.equal((await post({sessionId:current})).status,400);
    assert.equal((await post({sessionId:other})).status,204);assert.deepEqual(calls.at(-1),[user,current,other]);
  } finally {await new Promise(r=>server.close(r))}
});

test('password routes require authentication, csrf and current-account scope', async () => {
  const calls=[], expiresAt = new Date(Date.now()+60000);
  const passwordChange={async hasPassword(id){calls.push(['status',id]);return true},async change(...args){calls.push(['change',...args]);return {userId:user,sessionId:other,token:'new-refresh',expiresAt}}};
  const accessTokens={async issue(){return {token:'new-access',expiresAt}}};
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id:user},sessionId:current,roles:['user'],expiresAt}:null,false);
  const server=createApp(['http://localhost:3000'],{authorization,passwordChange,accessTokens}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const base=`http://127.0.0.1:${server.address().port}/api/v1/auth`, origin='http://localhost:3000';
    const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}), cookie=csrf.headers.get('set-cookie').split(';')[0], token=(await csrf.json()).data.csrfToken;
    const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid; metalearn-session=refresh-token`,'X-CSRF-Token':token,'Content-Type':'application/json'};
    assert.equal((await fetch(`${base}/security/password`)).status,401);
    assert.equal((await (await fetch(`${base}/security/password`,{headers})).json()).data.hasPassword,true);
    const post=(body,h=headers)=>fetch(`${base}/security/password`,{method:'POST',headers:h,body:JSON.stringify(body)});
    const body={currentPassword:'current-password',newPassword:'A New password 12345'};
    assert.equal((await post(body,{...headers,'X-CSRF-Token':'invalid'})).status,403);
    assert.equal((await post({...body,userId:'other'})).status,400);
    const response=await post(body);assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/metalearn-access=new-access/);
    assert.deepEqual(calls.at(-1).slice(0,6),['change',user,current,'refresh-token',body.currentPassword,body.newPassword]);
  } finally {await new Promise(r=>server.close(r))}
});

test('session controller preserves error responses and forwards unexpected failures', async () => {
  let result = 'unauthorized';
  const service = {
    async list() { throw new Error('private database detail'); },
    async revoke() { return result; }
  };
  const authorization = createAuthorization(async token => token === 'valid'
    ? { user: { id: user }, sessionId: current, roles: ['user'], expiresAt: new Date(Date.now() + 60000) }
    : null, false);
  const server = createApp(['http://localhost:3000'], { authorization, sessionManagement: service }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const headers = { Origin: origin, Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token': (await csrf.json()).data.csrfToken, 'Content-Type': 'application/json' };
    const failure = await fetch(`${base}/security/sessions`, { headers });
    assert.equal(failure.status, 500);
    assert.deepEqual(await failure.json(), { error: { code: 'INTERNAL_ERROR', message: 'Internal error.' } });
    const post = () => fetch(`${base}/security/sessions/revoke`, { method: 'POST', headers, body: JSON.stringify({ sessionId: other }) });
    const unauthorized = await post(); assert.equal(unauthorized.status, 401); assert.equal((await unauthorized.json()).error.code, 'UNAUTHORIZED');
    result = 'not_found'; const missing = await post(); assert.equal(missing.status, 404); assert.equal((await missing.json()).error.code, 'NOT_FOUND');
  } finally { await new Promise(resolve => server.close(resolve)); }
});


test('first-password route requires authentication, CSRF and matching password for the current account', async () => {
  const calls = [], expiresAt = new Date(Date.now() + 60000);
  const passwordChange = { async hasPassword() { return false; }, async canSetPassword() { return true; }, async setInitial(...args) { calls.push(args); return { userId: user, sessionId: other, token: 'new-refresh', expiresAt }; } };
  const accessTokens = { async issue() { return { token: 'new-access', expiresAt }; } };
  const authorization = createAuthorization(async value => value === 'valid' ? { user: { id: user }, sessionId: current, roles: ['user'], expiresAt } : null, false);
  const server = createApp(['http://localhost:3000'], { authorization, passwordChange, accessTokens }).listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const cookie = csrf.headers.get('set-cookie').split(';')[0], token = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: `${cookie}; metalearn-access=valid; metalearn-session=refresh-token`, 'X-CSRF-Token': token, 'Content-Type': 'application/json' };
    assert.deepEqual((await (await fetch(`${base}/security/password`, { headers })).json()).data, { hasPassword: false, canSetPassword: true });
    const post = (body, h = headers) => fetch(`${base}/security/password/initial`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    const body = { newPassword: 'A New password 12345', confirmPassword: 'A New password 12345' };
    assert.equal((await post(body, { ...headers, Cookie: cookie })).status, 401);
    assert.equal((await post(body, { ...headers, 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await post({ ...body, confirmPassword: 'different' })).status, 400);
    assert.equal((await post({ ...body, userId: 'other' })).status, 400);
    assert.equal((await post({ newPassword: 'weak', confirmPassword: 'weak' })).status, 400);
    assert.equal(calls.length, 0);
    const response = await post(body); assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie'), /metalearn-access=new-access/);
    assert.deepEqual(calls[0].slice(0, 4), [user, current, 'refresh-token', body.newPassword]);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
