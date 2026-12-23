import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAdministrationUsers } from '../dist/modules/administration/services/users-service.js';
import { createAccessManagement } from '../dist/modules/authorization/services/access-management.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { createApp } from '../dist/app.js';

const actor={userId:'actor',sessionId:'session'};
test('user count checks live credentials and staff count excludes privileged accounts',async()=>{
  let allowed=true, last='';const pool={async execute(sql,args){last=sql;assert.deepEqual(args,['actor','session']);return [allowed?[{total:23}]:[]]}};
  const service=createAdministrationUsers(pool);
  assert.equal(await service.count(actor,true),23);assert.match(last,/target|NOT EXISTS/);assert.match(last,/role_id='admin'/);assert.match(last,/g.permission='users:read'/);assert.match(last,/s.status='active'/);
  assert.equal(await service.count(actor,false),23);assert.match(last,/platform_owner p JOIN users actor/);assert.doesNotMatch(last,/g.permission/);
  allowed=false;assert.equal(await service.count(actor,true),null);assert.equal(await service.count(actor,false),null);
});
test('admin and audit totals recheck their independent grants and scope',async()=>{
  let grants=new Set(['admins:read','access-audit:read']),active=true,last='',args;
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,a){
    if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];
    if(sql.startsWith('SELECT p.user_id'))return [active?[{id:'owner'}]:[]];
    if(sql.includes('JOIN admin_permission_grants g'))return [active&&grants.has(a[1])?[{id:'actor'}]:[]];
    last=sql;args=a;return [[{total:12}]];
  }};
  const access=createAccessManagement({async getConnection(){return conn}});
  assert.equal(await access.count(actor,'admins',true),12);assert.match(last,/u.id<>\?/);assert.match(last,/NOT EXISTS/);assert.deepEqual(args,['actor']);
  assert.equal(await access.count(actor,'admins',false),12);assert.doesNotMatch(last,/u.id<>\?/);
  assert.equal(await access.count(actor,'audit',true),12);assert.match(last,/FROM access_audit/);
  grants.delete('access-audit:read');await assert.rejects(access.count(actor,'audit',true),{code:'UNAUTHORIZED'});assert.equal(await access.count(actor,'admins',true),12);
  active=false;await assert.rejects(access.count(actor,'admins',true),{code:'UNAUTHORIZED'});await assert.rejects(access.count(actor,'admins',false),{code:'UNAUTHORIZED'});
});
test('count endpoints require corresponding roles and independent permissions',async()=>{
  let roles=['user','admin'], grants=new Set(),valid=true;
  const auth=createAuthorization(async token=>valid&&token==='ok'?{user:{id:actor.userId},sessionId:actor.sessionId,roles,expiresAt:new Date(Date.now()+30000)}:null,false,async (_id,p)=>grants.has(p));
  const access={async count(_actor,kind,staff){return kind==='audit'?8:staff?3:4}};
  const users={async count(_actor,staff){return staff?5:7}};
  const server=createApp([],{authorization:auth,accessManagement:access,administrationUsers:users}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const get=path=>fetch(`http://127.0.0.1:${server.address().port}/api/v1/${path}`,{headers:{Cookie:'metalearn-access=ok'}});
    for(const path of ['admin/staff/users/count','access/staff/admins/count','access/staff/audit/count'])assert.equal((await get(path)).status,403);
    grants.add('users:read');let r=await get('admin/staff/users/count');assert.equal(r.status,200);assert.equal((await r.json()).data.total,5);assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal((await get('access/staff/admins/count')).status,403);grants.add('admins:read');r=await get('access/staff/admins/count');assert.equal((await r.json()).data.total,3);assert.equal((await get('access/staff/audit/count')).status,403);
    grants.add('access-audit:read');assert.equal((await (await get('access/staff/audit/count')).json()).data.total,8);
    grants.delete('users:read');assert.equal((await get('admin/staff/users/count')).status,403);assert.equal((await get('access/admins/count')).status,403);
    roles=['owner'];assert.equal((await (await get('admin/users/count')).json()).data.total,7);assert.equal((await (await get('access/admins/count')).json()).data.total,4);assert.equal((await get('access/staff/admins/count')).status,403);
    valid=false;assert.equal((await get('access/admins/count')).status,401);
  } finally {await new Promise(resolve=>server.close(resolve));}
});
