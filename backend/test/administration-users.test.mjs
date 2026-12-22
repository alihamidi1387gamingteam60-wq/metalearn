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
  const pool={async query(sql,args){observed.push({sql,args});return [Array.from({length:observed.length===1?11:2},(_,i)=>({id:idFor(20-i),cursorCreatedAt:timestamp,displayName:'User',status:'active',isOwner:0,isAdmin:0,isTeacher:i===0?1:0}))]}};
  const users=createAdministrationUsers(pool);const result=await users.list('a%_',null);
  assert.equal(result.items.length,10);assert.equal(result.items[0].isTeacher,true);assert.equal(result.items[1].isTeacher,false);
  assert.match(observed[0].sql,/ORDER BY u.created_at DESC, u.id DESC/);assert.match(observed[0].sql,/u.created_at = \? AND u.id < \?/);assert.match(observed[0].sql,/role_id='teacher'/);
  assert.equal(result.nextCursor,`${timestamp}|${idFor(11)}`);assert.equal(observed[0].args[5],'a\\%\\_%');assert.ok(!observed[0].sql.includes('a%_'));
  assert.equal('cursorCreatedAt' in result.items[0],false);
  await users.list('a%_',result.nextCursor);assert.deepEqual(observed[1].args.slice(0,4),[timestamp,timestamp,timestamp,idFor(11)]);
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
