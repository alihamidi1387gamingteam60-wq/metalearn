import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUserSessions } from '../dist/modules/administration/services/user-sessions.js';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

const actor='11111111-1111-4111-8111-111111111111', current='22222222-2222-4222-8222-222222222222', target='33333333-3333-4333-8333-333333333333', session='44444444-4444-4444-8444-444444444444',owner='55555555-5555-4555-8555-555555555555';
function fake() {
  const state={grants:new Set(['users:read','users:sessions:revoke']),role:true,active:true,owner:true,protected:false,sessionExists:true,failAudit:false,calls:[],rollbacks:0,commits:0};
  const conn={async beginTransaction(){},async commit(){state.commits++},async rollback(){state.rollbacks++},release(){},async execute(sql,args){state.calls.push([sql,args]);
    if(sql.startsWith('SELECT user_id FROM platform_owner'))return [state.owner?[{user_id:owner}]:[]];
    if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [state.owner&&state.active?[{user_id:owner}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u\n    JOIN auth_sessions'))return [state.active&&state.role&&state.grants.has(args[1])?[{id:actor}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u WHERE')){assert.match(sql,/NOT EXISTS \(SELECT 1 FROM platform_owner/);assert.match(sql,/role_id='admin'/);return [state.protected?[]:[{id:target}]];}
    if(sql.startsWith('SELECT display_name FROM users'))return [[{display_name:'Target'}]];
    if(sql.startsWith('SELECT id, user_agent'))return [[{id:session,user_agent:'Browser',last_seen_at:new Date('2026-01-01T00:00:00Z')}]];
    if(sql.startsWith('SELECT id FROM auth_sessions'))return [state.sessionExists?[{id:session}]:[]];
    if(sql.startsWith('INSERT INTO access_audit')&&state.failAudit)throw Error('audit failure');
    return [{affectedRows:1}];
  }};
  return {state,service:createUserSessions({async getConnection(){return conn}})};
}
test('staff session access checks both grants, scope, active session and current-session protection in transaction',async()=>{
  const {state,service}=fake(),p={userId:actor,sessionId:current};
  const list=()=>service.list(p,target,true,null),revoke=(id=session,name='Target')=>service.revoke(p,target,true,id,name);
  assert.equal((await list()).data.items[0].id,session);assert.equal((await revoke()).status,'ok');
  assert.ok(state.calls.some(([sql,args])=>sql.startsWith('UPDATE refresh_tokens')&&args[0]===session));
  assert.ok(state.calls.some(([sql,args])=>sql.startsWith('INSERT INTO access_audit')&&args[3]==='session_revoked'));
  assert.equal((await revoke(current)).status,'conflict');assert.equal((await revoke(session,'Wrong')).status,'conflict');
  state.sessionExists=false;assert.equal((await revoke()).status,'not_found');state.sessionExists=true;
  state.protected=true;assert.equal((await list()).status,'not_found');assert.equal((await revoke()).status,'not_found');state.protected=false;
  state.grants.delete('users:sessions:revoke');assert.equal((await list()).status,'unauthorized');assert.equal((await revoke()).status,'unauthorized');state.grants.add('users:sessions:revoke');
  state.grants.delete('users:read');assert.equal((await list()).status,'unauthorized');assert.equal((await revoke()).status,'unauthorized');state.grants.add('users:read');
  state.active=false;assert.equal((await revoke()).status,'unauthorized');state.active=true;state.role=false;assert.equal((await list()).status,'unauthorized');state.role=true;
  state.failAudit=true;const before=state.rollbacks;await assert.rejects(revoke(),/audit failure/);assert.equal(state.rollbacks,before+1);
});
test('owner session access rechecks owner and cannot revoke own current session',async()=>{
  const {state,service}=fake(),p={userId:owner,sessionId:current};
  assert.equal((await service.revoke(p,owner,false,current,'Target')).status,'conflict');
  assert.equal((await service.revoke(p,target,false,session,'Target')).status,'ok');
  state.owner=false;assert.equal((await service.list(p,target,false,null)).status,'unauthorized');
});
test('session endpoints enforce role, permission, validation and CSRF',async()=>{
  let roles=['user','admin'];const grants=new Set(),calls=[];const auth=createAuthorization(async token=>token==='valid'?{user:{id:actor},sessionId:current,roles,expiresAt:new Date(Date.now()+60000)}:null,false,async(_id,grant)=>grants.has(grant));
  const users={sessions:{async list(...args){calls.push(['list',...args]);return {status:'ok',data:{items:[],nextCursor:null}}},async revoke(...args){calls.push(['revoke',...args]);return {status:'ok',data:null}}}};
  const origin='http://localhost:3000',server=createApp([origin],{authorization:auth,administrationUsers:users}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`,res=await fetch(base+'/csrf',{headers:{Origin:origin}}),token=(await res.json()).data.csrfToken,cookie=res.headers.get('set-cookie').split(';')[0];const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'},url=`${base}/staff/users/${target}/sessions`;
    const remove=(h=headers,body={confirmName:'Target'})=>fetch(`${url}/${session}`,{method:'DELETE',headers:h,body:JSON.stringify(body)});
    assert.equal((await fetch(url,{headers})).status,403);grants.add('users:sessions:revoke');assert.equal((await fetch(url,{headers})).status,200);
    assert.equal((await fetch(url+'?after=bad',{headers})).status,400);assert.equal((await remove({...headers,'X-CSRF-Token':'bad'})).status,403);assert.equal((await remove(headers,{confirmName:'Target',extra:true})).status,400);
    assert.equal((await remove()).status,204);assert.deepEqual(calls.at(-1),['revoke',{userId:actor,sessionId:current},target,true,session,'Target']);
    grants.clear();assert.equal((await remove()).status,403);roles=['user'];grants.add('users:sessions:revoke');assert.equal((await remove()).status,403);
    roles=['owner'];assert.equal((await fetch(`${base}/users/${target}/sessions`,{headers})).status,200);assert.equal(calls.at(-1)[3],false);
  }finally{await new Promise(r=>server.close(r))}
});
