import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { createAdministrationUsers } from '../dist/modules/administration/services/users-service.js';
const id='11111111-1111-4111-8111-111111111111';
test('user directory checks owner on every endpoint and validates parameters',async()=>{
  let roles=['user'];const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async list(q,c){calls.push([q,c]);return {items:[],nextCursor:null}},async detail(i){calls.push(i);return null}};
  const server=createApp([],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin/users`;const headers={Cookie:'metalearn-access=valid'};
    assert.equal((await fetch(base)).status,401);assert.equal((await fetch(base,{headers})).status,403);roles=['admin'];assert.equal((await fetch(base,{headers})).status,403);roles=['owner'];
    assert.equal((await fetch(base+'?bad=x',{headers})).status,400);assert.equal((await fetch(base+'?after='+encodeURIComponent('2026-02-30 20:29:00.123|'+id),{headers})).status,400);assert.equal((await fetch(base+'?after='+id,{headers})).status,400);assert.equal((await fetch(base+'/bad',{headers})).status,400);
    assert.equal((await fetch(base+'?q=ali',{headers})).status,200);assert.deepEqual(calls[0],['ali',null]);assert.equal((await fetch(base+'/'+id,{headers})).status,404);
  }finally{await new Promise(r=>server.close(r))}
});
test('directory uses newest-first stable cursors and binds searches',async()=>{
  const observed=[]; const timestamp='2026-12-20 20:29:00.123';
  const idFor=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
  const pool={async query(sql,args){observed.push({sql,args});return [Array.from({length:observed.length===1?8:2},(_,i)=>({id:idFor(20-i),cursorCreatedAt:timestamp,displayName:'User',status:'active',isOwner:0,isAdmin:0,isTeacher:i===0?1:0}))]}};
  const users=createAdministrationUsers(pool);const result=await users.list('a%_',null);
  assert.equal(result.items.length,7);assert.equal(result.items[0].isTeacher,true);assert.equal(result.items[1].isTeacher,false);
  assert.match(observed[0].sql,/ORDER BY u.created_at DESC, u.id DESC LIMIT 8/);assert.match(observed[0].sql,/u.created_at = \? AND u.id < \?/);assert.match(observed[0].sql,/role_id='teacher'/);
  assert.equal(result.nextCursor,`${timestamp}|${idFor(14)}`);assert.equal(observed[0].args[5],'a\\%\\_%');assert.ok(!observed[0].sql.includes('a%_'));
  assert.equal('cursorCreatedAt' in result.items[0],false);
  const last=await users.list('a%_',result.nextCursor);assert.deepEqual(observed[1].args.slice(0,4),[timestamp,timestamp,timestamp,idFor(14)]);assert.equal(last.nextCursor,null);
});
test('owner-only user wallet and target photo enforce access, cursor and target boundaries',async()=>{
  let roles=['user']; const reads=[]; const other='22222222-2222-4222-8222-222222222222';
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async exists(i){return i===other},async photoKey(i){reads.push(['key',i]);return i===other?'target-key':null}};
  const demoWallet={async read(...args){reads.push(['wallet',...args]);return {balance:15,entries:[],nextCursor:null}}};
  const avatarPhotos={async read(key){reads.push(['photo',key]);return Buffer.from('target-photo')}};
  const server=createApp([],{authorization,administrationUsers,demoWallet,avatarPhotos}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const base=`http://127.0.0.1:${server.address().port}/api/v1/admin/users/${other}`;const headers={Cookie:'metalearn-access=valid'};
    assert.equal((await fetch(base+'/wallet')).status,401); assert.equal((await fetch(base+'/photo',{headers})).status,403);
    roles=['admin']; assert.equal((await fetch(base+'/wallet',{headers})).status,403); assert.equal((await fetch(base+'/photo',{headers})).status,403); assert.deepEqual(reads,[]);
    roles=['owner']; assert.equal((await fetch(base+'/wallet?before=bad',{headers})).status,400); assert.equal((await fetch(base+'/wallet?limit=50',{headers})).status,400);
    const wallet=await fetch(base+'/wallet?before=12',{headers});assert.equal(wallet.status,200);assert.equal((await wallet.json()).data.mode,'demo');assert.deepEqual(reads[0],['wallet',other,'12',5]);
    const photo=await fetch(base+'/photo',{headers});assert.equal(photo.status,200);assert.equal(photo.headers.get('cache-control'),'private, no-store');assert.equal(await photo.text(),'target-photo');assert.deepEqual(reads.slice(1),[['key',other],['photo','target-key']]);
    assert.equal((await fetch(base.replace(other,id)+'/wallet',{headers})).status,404);assert.equal((await fetch(base.replace(other,id)+'/photo',{headers})).status,404);
  }finally{await new Promise(r=>server.close(r))}
});
test('directory details do not expose stored photo keys, and list excludes detail columns',async()=>{
  const sqls=[]; const pool={async query(sql){sqls.push(sql);return [[]]},async execute(sql){sqls.push(sql);if(sql.includes('FROM users'))return [[{id,displayName:'User',status:'active',createdAt:'2026-12-20T20:29:00.123000',avatarId:2,avatarPhotoKey:'secret',isOwner:0,isAdmin:0,isTeacher:0}]];return [[]]}};
  const users=createAdministrationUsers(pool);await users.list('',null);const result=await users.detail(id);
  assert.ok(!sqls[0].includes('AS createdAt')); assert.ok(!sqls[0].includes('avatar_photo_key'));assert.equal(result.hasPhoto,true);assert.ok(!('avatarPhotoKey' in result));assert.match(sqls[1], /DATE_FORMAT\(u\.created_at/);assert.equal(result.createdAt,'2026-12-20T20:29:00.123000');
});
test('owner can read stored wallet entries when user top-ups are disabled',async()=>{
  let roles=['owner'];const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async exists(i){return i===id}};
  const adminWalletHistory={async read(...args){calls.push(args);return {balance:120000,entries:[{id:'9',amount:50000,balanceAfter:120000,createdAt:new Date()}],nextCursor:'9'}}};
  const server=createApp([],{authorization,administrationUsers,adminWalletHistory}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const origin=`http://127.0.0.1:${server.address().port}`;const headers={Cookie:'metalearn-access=valid'};
    const response=await fetch(`${origin}/api/v1/admin/users/${id}/wallet?before=10`,{headers});assert.equal(response.status,200);const data=(await response.json()).data;assert.equal(data.entries[0].amount,50000);assert.deepEqual(calls,[[id,'10',5]]);
    assert.equal((await fetch(`${origin}/api/v1/auth/wallet`,{headers})).status,404);
    roles=['admin'];assert.equal((await fetch(`${origin}/api/v1/admin/users/${id}/wallet`,{headers})).status,403);assert.equal(calls.length,1);
  }finally{await new Promise(r=>server.close(r))}
});
test('account status transitions are atomic, revoke sessions and reject stale confirmations',async()=>{
  const calls=[];let state='active',failAudit=false;
  const conn={async beginTransaction(){calls.push('begin')},async commit(){calls.push('commit')},async rollback(){calls.push('rollback')},release(){calls.push('release')},async execute(sql,args){calls.push([sql,args]);
    if(sql.startsWith('SELECT p.user_id'))return [[{user_id:id}]];
    if(sql.startsWith('SELECT display_name'))return [[{display_name:'Target',account_status:state}]];
    if(sql.startsWith('UPDATE users')){state=args[0];return [{}]}
    if(sql.startsWith('INSERT INTO access_audit')&&failAudit)throw new Error('audit failed');
    return [{}];
  }};
  const users=createAdministrationUsers({async getConnection(){return conn}});const actor={userId:id,sessionId:id};const target='22222222-2222-4222-8222-222222222222';
  assert.equal(await users.setStatus(actor,target,'active','Target'),'ok');assert.equal(state,'suspended');
  assert.ok(calls.some(x=>Array.isArray(x)&&x[0].startsWith('UPDATE refresh_tokens')));assert.ok(calls.some(x=>Array.isArray(x)&&x[0].startsWith('UPDATE auth_sessions')));assert.ok(calls.some(x=>Array.isArray(x)&&x[0].includes('access_audit')));
  assert.equal(await users.setStatus(actor,target,'active','Target'),'conflict');assert.equal(await users.setStatus(actor,target,'suspended','Wrong'),'conflict');assert.equal(await users.setStatus(actor,id,'active','Target'),'conflict');
  assert.equal(await users.setStatus(actor,target,'suspended','Target'),'ok');assert.equal(state,'active');
  failAudit=true;await assert.rejects(users.setStatus(actor,target,'active','Target'));assert.equal(calls.at(-2),'rollback');
});
test('user status endpoint requires owner, CSRF and a strict confirmation',async()=>{
  let roles=['owner'];const changes=[];const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async setStatus(...args){changes.push(args);return 'ok'}};
  const origin='http://localhost:3000';const server=createApp([origin],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`;const c=await fetch(base+'/csrf',{headers:{Origin:origin}});const token=(await c.json()).data.csrfToken;const cookie=c.headers.get('set-cookie').split(';')[0];const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'};
    const url=base+'/users/22222222-2222-4222-8222-222222222222/status';const put=(body,h=headers)=>fetch(url,{method:'PUT',headers:h,body:JSON.stringify(body)});
    assert.equal((await put({expectedStatus:'active',confirmName:'Target'},{...headers,'X-CSRF-Token':'invalid'})).status,403);roles=['admin'];assert.equal((await put({expectedStatus:'active',confirmName:'Target'})).status,403);roles=['owner'];assert.equal((await put({expectedStatus:'pending',confirmName:'Target'})).status,400);assert.equal((await put({expectedStatus:'active',confirmName:'Target',extra:true})).status,400);
    const response=await put({expectedStatus:'active',confirmName:'Target'});assert.equal(response.status,200);assert.equal((await response.json()).data.status,'suspended');assert.equal(changes.length,1);assert.deepEqual(changes[0],[{userId:id,sessionId:id},'22222222-2222-4222-8222-222222222222','active','Target']);
  }finally{await new Promise(r=>server.close(r))}
});

test('current owner-only endpoints fail closed for an admin even with grants and valid CSRF', async () => {
  const actor = id, target = '22222222-2222-4222-8222-222222222222';
  const invoked = [];
  const authorization = createAuthorization(
    async token => token === 'valid' ? { user:{id:actor}, sessionId:actor, roles:['user','admin'], expiresAt:new Date(Date.now()+60000) } : null,
    false, async () => true
  );
  const administrationUsers = Object.fromEntries(['list','detail','exists','photoKey','setStatus','deleteAccount'].map(name => [name, async (...args) => { invoked.push([name,...args]); return null; }]));
  const wallet = { async read() { invoked.push(['wallet']); return {balance:0,entries:[],nextCursor:null}; } };
  const origin='http://localhost:3000';
  const server=createApp([origin], { authorization, administrationUsers, adminWalletHistory:wallet }).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`;
    const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}});
    const token=(await csrf.json()).data.csrfToken, cookie=csrf.headers.get('set-cookie').split(';')[0];
    const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'};
    const requests=[
      [`/users?q=hidden`,{}], [`/users/${target}`,{}], [`/users/${target}/photo`,{}], [`/users/${target}/wallet`,{}],
      [`/users/${target}/status`,{method:'PUT',body:JSON.stringify({expectedStatus:'active',confirmName:'Target'})}],
      [`/users/${target}`,{method:'DELETE',body:JSON.stringify({confirmName:'Target'})}]
    ];
    for (const [path,options] of requests) {
      const response=await fetch(`${base}${path}`,{...options,headers});
      assert.equal(response.status,403,`${options.method || 'GET'} ${path}`);
    }
    assert.deepEqual(invoked,[]);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});

test('scoped admin directory binds name search and rechecks role, grant, session and target visibility in SQL', async () => {
  const queries=[];const timestamp='2026-12-20 20:29:00.123';
  const pool={async query(sql,args){queries.push({sql,args});return [[{id,displayName:'Visible',status:'active',isTeacher:1,cursorCreatedAt:timestamp,email:'secret',avatarPhotoKey:'private'}]]},
    async execute(sql,args){queries.push({sql,args});return [[{id,displayName:'Visible',status:'active',createdAt:'2026-12-20T20:29:00.123000',isTeacher:0,email:'secret'}]]}};
  const users=createAdministrationUsers(pool),actor={userId:id,sessionId:id};
  const page=await users.staffList(actor,'a%_',null);
  assert.deepEqual(page.items,[{id,displayName:'Visible',status:'active',isAdmin:false,isTeacher:true}]);
  assert.equal(queries[0].args[7],'a\\%\\_%');assert.equal(queries[0].args.at(-1).toString(),'a\\%\\_%');
  for(const {sql} of queries){assert.match(sql,/target_owner/);assert.match(sql,/target_admin/);assert.match(sql,/g\.permission='users:read'/);assert.match(sql,/s\.status='active'/);assert.match(sql,/contact_grant.permission='users:contacts:read'/);assert.doesNotMatch(sql,/avatar_photo_key|demo_wallet_entries/)}
  const detail=await users.staffDetail(actor,id);assert.deepEqual(detail,{id,displayName:'Visible',status:'active',createdAt:'2026-12-20T20:29:00.123000',isAdmin:false,isTeacher:false,avatarId:null,hasPhoto:false});
  assert.match(queries[0].sql,/admin_read.permission='admins:read'/);assert.match(queries[0].sql,/u.id<>actor.id/);
  assert.match(queries[1].sql,/target_owner/);assert.match(queries[1].sql,/target_admin/);assert.match(queries[1].sql,/g\.permission='users:read'/);assert.doesNotMatch(queries[1].sql,/user_contacts|demo_wallet_entries/);
  assert.deepEqual(queries[1].args,[id,id,id]);
});

test('admin directory requires live admin role and users:read on every request', async () => {
  let roles=['user','admin'],grant=false; const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false,async(_id,permission)=>permission==='users:read'&&grant);
  const administrationUsers={async staffList(...args){calls.push(args);return {items:[],nextCursor:null}},async staffDetail(...args){calls.push(args);return null}};
  const server=createApp([],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin/staff/users`,headers={Cookie:'metalearn-access=valid'};
    assert.equal((await fetch(base)).status,401);assert.equal((await fetch(base,{headers})).status,403);
    grant=true;assert.equal((await fetch(base+'?q=ali',{headers})).status,200);assert.deepEqual(calls[0],[{userId:id,sessionId:id},'ali',null]);
    assert.equal((await fetch(base+'/bad',{headers})).status,400);assert.equal((await fetch(base+'/'+id,{headers})).status,404);
    roles=['user'];assert.equal((await fetch(base,{headers})).status,403);roles=['user','admin'];grant=false;assert.equal((await fetch(base,{headers})).status,403);
  } finally {await new Promise(r=>server.close(r))}
});

test('staff sensitive operations recheck permission, session and protected target under transaction locks', async () => {
  const target='22222222-2222-4222-8222-222222222222';let allow=true,visible=true,owner=true;const calls=[];
  const conn={async beginTransaction(){calls.push('begin')},async commit(){calls.push('commit')},async rollback(){calls.push('rollback')},release(){calls.push('release')},async execute(sql,args){calls.push([sql,args]);
    if(sql.startsWith('SELECT user_id FROM platform_owner')) return [owner?[{user_id:'owner'}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u\n    JOIN auth_sessions')) return [allow?[{id}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u WHERE')) return [visible?[{id:target}]:[]];
    if(sql.startsWith('SELECT display_name, account_status')) return [[{display_name:'Target',account_status:'active'}]];
    if(sql.startsWith('SELECT display_name, avatar_photo_key')) return [[{display_name:'Target',avatar_photo_key:null}]];
    return [{}];
  }};
  const users=createAdministrationUsers({async getConnection(){return conn}}),actor={userId:id,sessionId:id};
  assert.equal(await users.setStatus(actor,target,'active','Target',true),'ok');
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0].includes('g.permission=?')&&c[1][1]==='users:suspend'));
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0].includes('NOT EXISTS')&&c[0].includes('FOR UPDATE')));
  calls.length=0;allow=false;assert.equal(await users.setStatus(actor,target,'active','Target',true),'unauthorized');assert.ok(!calls.some(c=>Array.isArray(c)&&c[0].startsWith('UPDATE users')));
  allow=true;visible=false;calls.length=0;assert.equal(await users.deleteAccount(actor,target,'Target',true),'not_found');assert.ok(!calls.some(c=>Array.isArray(c)&&c[0].startsWith('DELETE')));
  visible=true;calls.length=0;assert.equal(await users.deleteAccount(actor,id,'Target',true),'not_found');assert.ok(!calls.some(c=>Array.isArray(c)&&c[0].startsWith('DELETE')));
  calls.length=0;assert.equal(await users.deleteAccount(actor,target,'Wrong',true),'conflict');assert.ok(!calls.some(c=>Array.isArray(c)&&c[0].startsWith('DELETE')));
  calls.length=0;assert.equal(await users.deleteAccount(actor,target,'Target',true),'ok');assert.ok(calls.some(c=>Array.isArray(c)&&c[1]?.[1]==='users:delete'));assert.ok(calls.some(c=>Array.isArray(c)&&c[0].startsWith('DELETE FROM users')));
  owner=false;assert.equal(await users.deleteAccount(actor,target,'Target',true),'unauthorized');
});

test('delegated status and deletion require independent grants and CSRF', async () => {
  let grants=new Set(),roles=['user','admin'];const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false,async(_id,p)=>grants.has(p));
  const administrationUsers={async setStatus(...args){calls.push(['status',...args]);return 'ok'},async deleteAccount(...args){calls.push(['delete',...args]);return 'ok'}};
  const origin='http://localhost:3000',server=createApp([origin],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`,csrf=await fetch(base+'/csrf',{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0];
    const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'},target='22222222-2222-4222-8222-222222222222',url=base+'/staff/users/'+target;
    const status=(h=headers)=>fetch(url+'/status',{method:'PUT',headers:h,body:JSON.stringify({expectedStatus:'active',confirmName:'Target'})});
    const remove=()=>fetch(url,{method:'DELETE',headers,body:JSON.stringify({confirmName:'Target'})});
    assert.equal((await status()).status,403);assert.equal((await remove()).status,403);grants.add('users:suspend');
    assert.equal((await status({...headers,'X-CSRF-Token':'bad'})).status,403);assert.equal((await status()).status,200);assert.equal((await remove()).status,403);
    grants.add('users:delete');assert.equal((await remove()).status,204);assert.equal(calls.length,2);assert.equal(calls[0].at(-1),true);assert.equal(calls[1].at(-1),true);
    roles=['user'];assert.equal((await status()).status,403);assert.equal((await remove()).status,403);
  } finally {await new Promise(r=>server.close(r))}
});

test('sensitive staff data requires both directory and separate data grants under locks', async () => {
  const target='22222222-2222-4222-8222-222222222222',calls=[];let grants=new Set(['users:read']),visible=true;
  const conn={async beginTransaction(){calls.push('begin')},async commit(){calls.push('commit')},async rollback(){calls.push('rollback')},release(){calls.push('release')},async execute(sql,args){calls.push([sql,args]);
    if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
    if(sql.startsWith('SELECT u.id FROM users u\n    JOIN auth_sessions'))return [grants.has(args[1])?[{id}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u WHERE'))return [visible?[{id:target}]:[]];
    if(sql.startsWith('SELECT type, value'))return [[{type:'email',value:'user@example.test',verifiedAt:new Date(),isPrimary:1}]];
    if(sql.includes('SUM(amount_toman)'))return [[{balance:'50'}]];
    throw Error(`unexpected ${sql}`);
  },async query(sql,args){calls.push([sql,args]);return [[{id:'1',amount:50,balanceAfter:'50',createdAt:new Date('2026-01-01T00:00:00Z')}]]}};
  const users=createAdministrationUsers({async getConnection(){return conn}}),actor={userId:id,sessionId:id};
  assert.equal((await users.staffSensitiveRead(actor,target,'contacts')).status,'unauthorized');assert.ok(!calls.some(c=>Array.isArray(c)&&c[0].startsWith('SELECT type, value')));
  grants.add('users:contacts:read');const contacts=await users.staffSensitiveRead(actor,target,'contacts');assert.equal(contacts.status,'ok');assert.equal(contacts.data[0].value,'user@example.test');
  assert.equal((await users.staffSensitiveRead(actor,target,'wallet')).status,'unauthorized');grants.add('wallets:read');const wallet=await users.staffSensitiveRead(actor,target,'wallet');assert.equal(wallet.status,'ok');assert.equal(wallet.data.balance,50);
  visible=false;assert.equal((await users.staffSensitiveRead(actor,target,'wallet')).status,'not_found');visible=true;grants.delete('users:read');assert.equal((await users.staffSensitiveRead(actor,target,'contacts')).status,'unauthorized');
});

test('staff contacts and wallet routes require their own grants and validate requests', async () => {
  let grants=new Set(['users:read']);const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles:['user','admin'],expiresAt:new Date(Date.now()+60000)}:null,false,async(_id,p)=>grants.has(p));
  const administrationUsers={async staffSensitiveRead(...args){calls.push(args);return args[2]==='wallet'?{status:'ok',kind:'wallet',data:{balance:0,entries:[],nextCursor:null}}:{status:'ok',kind:'contacts',data:[]}}};
  const wallet={async read(){throw Error('must use locked connection')}};
  const server=createApp([],{authorization,administrationUsers,adminWalletHistory:wallet}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const target='22222222-2222-4222-8222-222222222222',base=`http://127.0.0.1:${server.address().port}/api/v1/admin/staff/users/${target}`,headers={Cookie:'metalearn-access=valid'};
    assert.equal((await fetch(base+'/contacts',{headers})).status,403);assert.equal((await fetch(base+'/wallet',{headers})).status,403);assert.equal(calls.length,0);
    grants.add('users:contacts:read');assert.equal((await fetch(base+'/contacts',{headers})).status,200);assert.equal((await fetch(base+'/wallet',{headers})).status,403);
    grants.add('wallets:read');assert.equal((await fetch(base+'/wallet?limit=6',{headers})).status,400);assert.equal((await fetch(base+'/wallet?before=1',{headers})).status,200);
    assert.deepEqual(calls[1],[{userId:id,sessionId:id},target,'wallet','1']);
  } finally {await new Promise(r=>server.close(r))}
});

test('staff photo lookup applies the same scoped read policy without exposing the key', async () => {
  let query='';const actor={userId:id,sessionId:id},target='22222222-2222-4222-8222-222222222222';
  const users=createAdministrationUsers({async execute(sql,args){query=sql;assert.deepEqual(args,[target,id,id]);return [[{avatarPhotoKey:'private-key'}]]}});
  assert.equal(await users.staffPhotoKey(actor,target),'private-key');
  assert.match(query,/target_owner/);assert.match(query,/target_admin/);assert.match(query,/g\.permission='users:read'/);assert.match(query,/s\.status='active'/);
});


test('deleting another admin requires both grants under the owner lock and never permits owner or self', async () => {
  const target='22222222-2222-4222-8222-222222222222',ownerId='33333333-3333-4333-8333-333333333333';
  let grants=new Set(),active=true,role=true;const calls=[];
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){calls.push([sql,args]);
    if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:ownerId}]];
    if(sql.startsWith('SELECT u.id FROM users u\n    JOIN auth_sessions'))return [active&&role&&grants.has(args[1])?[{id}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u WHERE')) {
      assert.match(sql,/platform_owner/);assert.match(sql,/FOR UPDATE/);
      const permitted=args[0]!==ownerId && (args[0]!==target || (sql.includes("g.permission='admins:read'") && grants.has('admins:read')));
      return [permitted?[{id:args[0]}]:[]];
    }
    if(sql.startsWith('SELECT display_name, avatar_photo_key'))return [[{display_name:'Admin',avatar_photo_key:null}]];
    return [{}];
  }};
  const users=createAdministrationUsers({async getConnection(){return conn}}),actor={userId:id,sessionId:id};
  assert.equal(await users.deleteAccount(actor,target,'Admin',true),'unauthorized');
  grants.add('admins:read');assert.equal(await users.deleteAccount(actor,target,'Admin',true),'unauthorized');
  grants.delete('admins:read');grants.add('users:delete');assert.equal(await users.deleteAccount(actor,target,'Admin',true),'not_found');
  grants.add('admins:read');assert.equal(await users.deleteAccount(actor,ownerId,'Admin',true),'not_found');assert.equal(await users.deleteAccount(actor,id,'Admin',true),'not_found');
  assert.equal(await users.setStatus(actor,target,'active','Admin',true),'unauthorized');
  grants.add('users:suspend');assert.equal(await users.setStatus(actor,target,'active','Admin',true),'not_found');
  active=false;assert.equal(await users.deleteAccount(actor,target,'Admin',true),'unauthorized');active=true;role=false;assert.equal(await users.deleteAccount(actor,target,'Admin',true),'unauthorized');role=true;
  assert.equal(await users.deleteAccount(actor,target,'wrong',true),'conflict');assert.equal(await users.deleteAccount(actor,target,'Admin',true),'ok');
  assert.ok(calls.some(([sql,args])=>sql.includes("g.permission='admins:read'") && args[1]===actor.userId));
});
