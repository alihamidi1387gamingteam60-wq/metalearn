import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNotificationService,NotificationAccessError} from '../dist/modules/notifications/services/notification-service.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createApp} from '../dist/app.js';
const actor={userId:'staff',sessionId:'session'},time='2026-12-20 10:00:00.123000';
test('notifications recheck live role and session, return only targeted deliveries and page stably',async()=>{
 let role='admin',active=true,owner='owner',lastSql='',lastArgs=[],dataReads=0,commits=0,rollbacks=0;
 const entries=Array.from({length:10},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,message:`Message ${i+1}`,senderName:'Reviewer',createdAt:'2026-12-20T10:00:00.123000',cursorTime:i<8?time:'2026-12-19 10:00:00.123000',secret:'not returned'}));
 const conn={async beginTransaction(){},async commit(){commits++},async rollback(){rollbacks++},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [owner?[{id:owner}]:[]];
  if(sql.startsWith('SELECT u.id FROM users')){assert.deepEqual(args,['staff','session']);return [active?[{id:'staff'}]:[]]}
  if(sql.startsWith('SELECT role_id')){assert.deepEqual(args,['staff']);return [role==='admin'||role==='teacher'?[{role_id:role}]:[]]};throw Error(sql)
 },async query(sql,args){dataReads++;lastSql=sql;lastArgs=args;const cursor=sql.includes('n.created_at < ?')?{time:args.at(-4),id:args.at(-2)}:null;return [[...entries].sort((a,b)=>b.cursorTime.localeCompare(a.cursorTime)||b.id.localeCompare(a.id)).filter(row=>!cursor||row.cursorTime<cursor.time||(row.cursorTime===cursor.time&&row.id<cursor.id)).slice(0,args.at(-1))]}};
 const service=createNotificationService({async getConnection(){return conn}});
 for(const allowed of ['admin','teacher']){role=allowed;const first=await service.list(actor,null);assert.equal(first.items.length,7);assert.equal(first.items[0].message,'Message 8');assert.equal(first.items[0].secret,undefined);assert.equal(first.items[0].cursorTime,undefined);assert.match(lastSql,/r.user_id=\? AND n.audience='targeted'/);assert.deepEqual(lastArgs,['staff',8]);const second=await service.list(actor,first.nextCursor);assert.deepEqual(second.items.map(x=>x.message),['Message 1','Message 10','Message 9']);assert.equal(second.nextCursor,null)}
 role='user';let before=dataReads;await assert.rejects(service.list(actor,null),NotificationAccessError);assert.equal(dataReads,before);
 owner='staff';assert.equal((await service.list(actor,null)).items.length,7);active=false;before=dataReads;await assert.rejects(service.list(actor,null),NotificationAccessError);assert.equal(dataReads,before);active=true;owner=null;await assert.rejects(service.list(actor,null),NotificationAccessError);await assert.rejects(service.list(actor,'wrong'));assert.ok(commits>0);assert.ok(rollbacks>0);
});
test('notification HTTP endpoint checks authentication, input, access and disables caching',async()=>{
 let role='admin';const authorization=createAuthorization(async token=>token==='ok'?{user:{id:'staff'},sessionId:'session',roles:[role],expiresAt:new Date(Date.now()+30000)}:null,false);let calls=0;
 const notifications={async list(actor,cursor){calls++;assert.deepEqual(actor,{userId:'staff',sessionId:'session'});assert.equal(cursor,null);if(role==='user')throw new NotificationAccessError();return {items:[],nextCursor:null}}};
 const server=createApp([],{authorization,notifications}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));try{const url=`http://127.0.0.1:${server.address().port}/api/v1/notifications`,headers={Cookie:'metalearn-access=ok'};
  assert.equal((await fetch(url)).status,401);assert.equal((await fetch(`${url}?after=bad`,{headers})).status,400);assert.equal((await fetch(`${url}?other=1`,{headers})).status,400);let response=await fetch(url,{headers});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.deepEqual((await response.json()).data,{items:[],nextCursor:null});role='user';response=await fetch(url,{headers});assert.equal(response.status,403);assert.equal(calls,2);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
