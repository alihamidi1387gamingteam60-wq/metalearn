import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { isDemoWalletEnabled } from '../dist/modules/wallet/config/demo-wallet-config.js';
import { createDemoWallet } from '../dist/modules/wallet/services/demo-wallet.js';

const user = '11111111-1111-4111-8111-111111111111', session = '22222222-2222-4222-8222-222222222222', requestId = '33333333-3333-4333-8333-333333333333';

test('demo wallet service scopes writes, deduplicates retries, and rolls back failures', async () => {
  let active = true, broken = false, stored = null; const log = [];
  const conn = {
    async beginTransaction(){log.push('begin')}, async commit(){log.push('commit')}, async rollback(){log.push('rollback')}, release(){log.push('release')},
    async execute(sql, args) {
      log.push([sql, args]);
      if (sql.startsWith('SELECT u.id')) return [active ? [{id:user}] : []];
      if (sql.includes('WHERE user_id=? AND request_id=?') && sql.startsWith('SELECT')) return [stored ? [stored] : []];
      if (sql.startsWith('SELECT CAST(COALESCE')) return [[{balance:'0'}]];
      if (sql.startsWith('INSERT INTO demo_wallet_entries')) {
        if (broken) throw new Error('private');
        stored={id:'1', amount:args[2], balanceAfter:args[3], createdAt:new Date('2026-01-01T00:00:00Z')}; return [{}];
      }
      throw new Error(`Unexpected query: ${sql}`);
    }
  };
  const wallet = createDemoWallet({async getConnection(){return conn}});
  assert.equal((await wallet.topUp(user, session, requestId, 9999)).status, 'conflict'); assert.deepEqual(log, []);
  let result = await wallet.topUp(user, session, requestId, 50000);
  assert.equal(result.status, 'ok'); assert.equal(result.replayed, false); assert.equal(result.entry.balanceAfter, 50000);
  const insert = log.find(x => Array.isArray(x) && x[0].startsWith('INSERT'));
  assert.match(insert[0], /UTC_TIMESTAMP\(3\)/);
  assert.deepEqual(insert[1], [user, requestId, 50000, '50000']);
  result = await wallet.topUp(user, session, requestId, 50000); assert.equal(result.status, 'ok'); assert.equal(result.replayed, true);
  assert.equal(log.filter(x => Array.isArray(x) && x[0].startsWith('INSERT')).length, 1);
  assert.equal((await wallet.topUp(user, session, requestId, 100000)).status, 'conflict');
  active = false; assert.equal((await wallet.topUp(user, session, requestId, 50000)).status, 'unauthorized');
  active = true; stored = null; broken = true; await assert.rejects(wallet.topUp(user, session, requestId, 50000));
  assert.equal(log.at(-2), 'rollback'); assert.equal(log.at(-1), 'release');
});

test('demo wallet routes enforce identity, CSRF, limits and never trust submitted user IDs', async () => {
  let roles = ['user']; const calls = [];
  const authorization = createAuthorization(async token => token === 'valid' ? {user:{id:user}, sessionId:session, roles, expiresAt:new Date(Date.now()+60000)} : null, false);
  const demoWallet = { async read(...args){calls.push(['read',...args]);return {balance:0,entries:[],nextCursor:null}}, async topUp(...args){calls.push(['topUp',...args]);return {status:'ok',replayed:false,entry:{id:'1',amount:args[3],balanceAfter:args[3],createdAt:new Date()}}} };
  const server = createApp(['http://localhost:3000'], { authorization, demoWallet }).listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));
  try {
    const base=`http://127.0.0.1:${server.address().port}/api/v1/auth`, origin='http://localhost:3000';
    const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}), cookie=csrf.headers.get('set-cookie').split(';')[0], token=(await csrf.json()).data.csrfToken;
    const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'};
    const post=(body,h=headers)=>fetch(`${base}/wallet/demo-top-up`,{method:'POST',headers:h,body:JSON.stringify(body)});
    assert.equal((await fetch(`${base}/wallet`)).status,401);
    const read=await fetch(`${base}/wallet`,{headers});assert.equal(read.status,200);assert.equal((await read.json()).data.mode,'demo');assert.deepEqual(calls[0],['read',user,null,20]);
    assert.equal((await post({amount:50000,requestId},{...headers,'X-CSRF-Token':'wrong'})).status,403);
    for(const body of [{amount:9999,requestId},{amount:10000001,requestId},{amount:'50000',requestId},{amount:50000,requestId,userId:'other'},{amount:50000,requestId:'bad'}]) assert.equal((await post(body)).status,400);
    roles=['admin']; assert.equal((await post({amount:50000,requestId})).status,403); roles=['user'];
    const response=await post({amount:50000,requestId});assert.equal(response.status,201);assert.deepEqual(calls.at(-1),['topUp',user,session,requestId,50000]);
  } finally {await new Promise(r=>server.close(r));}
});

test('sandbox route is not mounted when demo wallet is not explicitly provided', async () => {
  const server=createApp(['http://localhost:3000']).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try { assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/wallet`)).status,404); }
  finally {await new Promise(r=>server.close(r));}
});

test('demo wallet requires explicit development opt-in', () => {
  assert.equal(isDemoWalletEnabled('development','true'),true);
  for (const [env,flag] of [['production','true'],['test','true'],['development',undefined],['development','false'],['development','TRUE']]) assert.equal(isDemoWalletEnabled(env,flag),false);
});
