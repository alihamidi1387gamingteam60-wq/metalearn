import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNotificationService,NotificationAccessError} from '../dist/modules/notifications/services/notification-service.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createApp} from '../dist/app.js';
const actor={userId:'staff',sessionId:'session'},time='2026-12-20 10:00:00.123000';
test('notifications recheck live role and session, scope targeted deliveries and page stably',async()=>{
 let role='admin',active=true,grant=false,deleteGrant=false,owner='owner',lastSql='',lastArgs=[],dataReads=0,commits=0,rollbacks=0;
 const entries=Array.from({length:10},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,message:`Message ${i+1}`,senderName:'Reviewer',createdAt:'2026-12-20T10:00:00.123000',cursorTime:i<8?time:'2026-12-19 10:00:00.123000',secret:'not returned'}));
 const conn={async beginTransaction(){},async commit(){commits++},async rollback(){rollbacks++},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [owner?[{id:owner}]:[]];
  if(sql.startsWith('SELECT u.id,u.display_name')){assert.deepEqual(args,['staff','session']);return [active?[{id:'staff',senderName:'Staff'}]:[]]}
  if(sql.startsWith('SELECT role_id')){assert.deepEqual(args,['staff']);return [role==='admin'||role==='teacher'?[{role_id:role}]:[]]};if(sql.startsWith('SELECT permission FROM admin_permission_grants'))return [[...(grant?[{permission:'notifications:send'}]:[]),...(deleteGrant?[{permission:'notifications:delete'}]:[])]];throw Error(sql)
 },async query(sql,args){dataReads++;lastSql=sql;lastArgs=args;const cursor=sql.includes('n.created_at < ?')?{time:args.at(-4),id:args.at(-2)}:null;return [[...entries].sort((a,b)=>b.cursorTime.localeCompare(a.cursorTime)||b.id.localeCompare(a.id)).filter(row=>!cursor||row.cursorTime<cursor.time||(row.cursorTime===cursor.time&&row.id<cursor.id)).slice(0,args.at(-1))]}};
 const service=createNotificationService({async getConnection(){return conn}});
 for(const allowed of ['admin','teacher']){role=allowed;const first=await service.list(actor,null);assert.equal(first.items.length,7);assert.equal(first.items[0].id,entries[7].id);assert.equal('message' in first.items[0],false);assert.equal('createdAt' in first.items[0],false);assert.equal(first.items[0].secret,undefined);assert.equal(first.items[0].cursorTime,undefined);assert.equal(first.canSend,false);assert.equal(first.canDelete,false);assert.match(lastSql,/n.audience='public' OR \(n.audience='targeted' AND \(n.sender_id=\? OR EXISTS/);assert.deepEqual(lastArgs,role==='admin'?['staff','staff','staff','staff',8]:['staff','staff','staff',8]);if(role==='admin')assert.match(lastSql,/n.created_at >= \(SELECT a.created_at FROM user_role_assignments/);const second=await service.list(actor,first.nextCursor);assert.deepEqual(second.items.map(x=>x.id),[entries[0].id,entries[9].id,entries[8].id]);assert.equal(second.nextCursor,null)}
 role='user';let before=dataReads;await assert.rejects(service.list(actor,null),NotificationAccessError);assert.equal(dataReads,before);
 grant=true;role='admin';assert.equal((await service.list(actor,null)).canSend,true);assert.equal((await service.list(actor,null)).canDelete,false);grant=false;deleteGrant=true;const deleteOnly=await service.list(actor,null);assert.equal(deleteOnly.canDelete,true);assert.equal(deleteOnly.canSend,false);role='teacher';assert.equal((await service.list(actor,null)).canDelete,false);owner='staff';const ownerPage=await service.list(actor,null);assert.equal(ownerPage.items.length,7);assert.equal(ownerPage.canDelete,true);active=false;before=dataReads;await assert.rejects(service.list(actor,null),NotificationAccessError);assert.equal(dataReads,before);active=true;owner=null;await assert.rejects(service.list(actor,null),NotificationAccessError);await assert.rejects(service.list(actor,'wrong'));assert.ok(commits>0);assert.ok(rollbacks>0);
});
test('notification HTTP endpoint checks authentication, input, access and disables caching',async()=>{
 let role='admin';const authorization=createAuthorization(async token=>token==='ok'?{user:{id:'staff'},sessionId:'session',roles:[role],expiresAt:new Date(Date.now()+30000)}:null,false);let calls=0;
 const notifications={async list(actor,cursor){calls++;assert.deepEqual(actor,{userId:'staff',sessionId:'session'});assert.equal(cursor,null);if(role==='user')throw new NotificationAccessError();return {items:[],nextCursor:null}}};
 const server=createApp([],{authorization,notifications}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));try{const url=`http://127.0.0.1:${server.address().port}/api/v1/notifications`,headers={Cookie:'metalearn-access=ok'};
  assert.equal((await fetch(url)).status,401);assert.equal((await fetch(`${url}?after=bad`,{headers})).status,400);assert.equal((await fetch(`${url}?other=1`,{headers})).status,400);let response=await fetch(url,{headers});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.deepEqual((await response.json()).data,{items:[],nextCursor:null});role='user';response=await fetch(url,{headers});assert.equal(response.status,403);assert.equal(calls,2);
 }finally{await new Promise(resolve=>server.close(resolve))}
});

test('broadcast creation requires Owner or active admin with independent grant, validates and snapshots sender',async()=>{
 let owner='owner',role='admin',active=true,grant=false,inserted=[],rollbacks=0,commits=0;
 const conn={async beginTransaction(){},async commit(){commits++},async rollback(){rollbacks++},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:owner}]];
  if(sql.startsWith('SELECT u.id,u.display_name'))return [active?[{id:'staff',senderName:'Verified Sender'}]:[]];
  if(sql.startsWith('SELECT role_id'))return [role==='admin'||role==='teacher'?[{role_id:role}]:[]];
  if(sql.startsWith('SELECT permission FROM admin_permission_grants'))return [grant?[{permission:'notifications:send'}]:[]];
  if(sql.startsWith('INSERT INTO notifications')){inserted.push([sql,args]);return [{affectedRows:1}]};throw Error(sql)
 }};const service=createNotificationService({async getConnection(){return conn}}),body={title:'Title',message:'Body\nSecond line'};
 for(const entry of [{role:'admin',grant:false,active:true},{role:'teacher',grant:true,active:true},{role:'user',grant:true,active:true},{role:'admin',grant:true,active:false}]){({role,grant,active}=entry);await assert.rejects(service.send(actor,body),NotificationAccessError);assert.equal(inserted.length,0)}
 role='admin';active=true;grant=true;await assert.rejects(service.send(actor,{title:'',message:'Hi'}));await assert.rejects(service.send(actor,{...body,extra:'bad'}));await assert.rejects(service.send(actor,{title:'x'.repeat(121),message:'Hi'}));await assert.rejects(service.send(actor,{title:'x',message:'x'.repeat(3001)}));
 const result=await service.send(actor,body);assert.match(result.id,/^[0-9a-f-]{36}$/);assert.match(inserted[0][0],/VALUES \(\?,'public',\?,\?,\?\)/);assert.deepEqual(inserted[0][1].slice(1,3),['staff','Verified Sender']);assert.deepEqual(JSON.parse(inserted[0][1][3].split('metalearn-notification:v1:')[1]),{title:'Title',body:'Body\nSecond line'});
 grant=false;await assert.rejects(service.send(actor,body),NotificationAccessError);owner='staff';await service.send(actor,body);assert.equal(inserted.length,2);assert.equal(commits,2);assert.ok(rollbacks>=5);
});

test('broadcast POST uses CSRF, authenticated principal and rejects invalid bodies or revoked permission',async()=>{
 const auth=createAuthorization(async token=>token==='ok'?{user:{id:'staff'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);let allowed=true,calls=[];
 const notifications={async list(){return {items:[],nextCursor:null,canSend:allowed}},async send(...args){calls.push(args);if(!allowed)throw new NotificationAccessError();return {id:'id'}}};
 const origin='http://localhost:3000',server=createApp([origin],{authorization:auth,notifications}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const url=`http://127.0.0.1:${server.address().port}/api/v1/notifications`,body=JSON.stringify({title:'Hello',message:'World'});
  assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body})).status,403);
  const csrf=await fetch(`${url}/csrf`,{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0];const headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:origin,'X-CSRF-Token':token,'Content-Type':'application/json'};
  assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({title:'',message:'x'})})).status,400);assert.equal(calls.length,0);
  assert.equal((await fetch(url,{method:'POST',headers:{...headers,Origin:'http://evil.example'},body})).status,403);assert.equal(calls.length,0);
  const response=await fetch(url,{method:'POST',headers,body});assert.equal(response.status,201);assert.deepEqual(calls[0],[actor,{title:'Hello',message:'World'}]);allowed=false;assert.equal((await fetch(url,{method:'POST',headers,body})).status,403);
 }finally{await new Promise(r=>server.close(r))}
});

test('inbox decodes new public titles while preserving historical targeted and legacy messages verbatim',async()=>{
 const prefix='metalearn-notification:v1:';const rows=[
  {id:'1',audience:'public',message:prefix+JSON.stringify({title:'Public title',body:'Public text'}),senderName:'Sender',createdAt:'2026-12-20T10:00:00.123000',cursorTime:time},
  {id:'2',audience:'targeted',message:prefix+JSON.stringify({title:'not interpreted',body:'original'}),senderName:'Sender',createdAt:'2026-12-20T10:00:00.123000',cursorTime:time},
  {id:'3',audience:'public',message:'Older plain message',senderName:'Sender',createdAt:'2026-12-20T10:00:00.123000',cursorTime:time}
 ];const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.startsWith('SELECT user_id AS id'))return [[{id:'staff'}]];if(sql.startsWith('SELECT u.id,u.display_name'))return [[{id:'staff',senderName:'Sender'}]];throw Error(sql)},async query(){return [rows]}};
 const page=await createNotificationService({async getConnection(){return conn}}).list(actor,null);assert.equal(page.canSend,true);assert.deepEqual(page.items.map(({title})=>title),['Public title',null,null]);assert.ok(page.items.every(item=>!('message' in item)));
});

test('detail and permanent deletion recheck independent permission and visible recipient scope',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js');const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',targeted='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',foreign='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
 let owner='owner',role='admin',active=true,grants=[],deleted=[],rollbacks=0;const queries=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){rollbacks++},release(){},async execute(sql,args){queries.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:owner}]];if(sql.startsWith('SELECT u.id,u.display_name'))return [active?[{id:'staff',senderName:'Staff'}]:[]];if(sql.startsWith('SELECT role_id'))return [role==='admin'||role==='teacher'?[{role_id:role}]:[]];if(sql.startsWith('SELECT permission'))return [grants.map(permission=>({permission}))];
  if(sql.startsWith('SELECT n.id,n.audience')){assert.deepEqual(args,[id,'staff','staff','staff']);return [[{id,audience:'public',message:'metalearn-notification:v1:{"title":"Title","body":"Private details"}',senderName:'Sender',createdAt:'2026-01-01T00:00:00.000000'}]]}
  if(sql.startsWith('SELECT n.id FROM notifications')){if(owner!=='staff')assert.deepEqual(args.slice(1),role==='admin'?['staff','staff','staff']:['staff','staff']);else assert.equal(args.length,1);return [args[0]===foreign&&owner!=='staff'?[]:[{id:args[0]}]]}
  if(sql.startsWith('DELETE FROM notifications')){deleted.push(args[0]);return [{affectedRows:1}]};throw Error(sql)
 }};const service=createNotificationService({async getConnection(){return conn}});
 const detail=await service.detail(actor,id);assert.equal(detail.title,'Title');assert.equal(detail.message,'Private details');assert.equal(detail.canDelete,false);assert.match(queries.find(([sql])=>sql.startsWith('SELECT n.id,n.audience'))[0],/r.user_id=\?/);
 await assert.rejects(service.remove(actor,id,{confirmation:'حذف'}),NotificationAccessError);grants=['notifications:send'];await assert.rejects(service.remove(actor,id,{confirmation:'حذف'}),NotificationAccessError);
 grants=['notifications:delete'];assert.equal((await service.detail(actor,id)).canDelete,true);await assert.rejects(service.remove(actor,foreign,{confirmation:'حذف'}),NotificationNotFoundError);assert.equal(deleted.length,0);
 await assert.rejects(service.remove(actor,id,{confirmation:'bad'}));assert.equal(deleted.length,0);await service.remove(actor,id,{confirmation:'حذف'});await service.remove(actor,targeted,{confirmation:'حذف'});assert.deepEqual(deleted,[id,targeted]);assert.match(queries.find(([sql])=>sql.startsWith('SELECT n.id FROM notifications'))[0],/FOR UPDATE/);
 role='teacher';await assert.rejects(service.remove(actor,id,{confirmation:'حذف'}),NotificationAccessError);role='admin';active=false;await assert.rejects(service.remove(actor,id,{confirmation:'حذف'}),NotificationAccessError);active=true;grants=[];owner='staff';await service.remove(actor,id,{confirmation:'حذف'});assert.equal(deleted.length,3);assert.ok(rollbacks>=5);
});

test('notification detail and delete HTTP routes enforce CSRF, strict inputs and not-found privacy',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js');const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',origin='http://localhost:3000',calls=[];let allowed=true,visible=true;
 const auth=createAuthorization(async token=>token==='ok'?{user:{id:'staff'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const notifications={async detail(a,key){calls.push(['detail',a,key]);if(!visible)throw new NotificationNotFoundError();return {id:key,title:'Title',message:'Body',canDelete:allowed}},async remove(a,key,body){calls.push(['delete',a,key,body]);if(!allowed)throw new NotificationAccessError();if(!visible)throw new NotificationNotFoundError();return {deleted:true}}};
 const server=createApp([origin],{authorization:auth,notifications}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));try{const base=`http://127.0.0.1:${server.address().port}/api/v1/notifications`,url=`${base}/${id}`,cookieAuth={Cookie:'metalearn-access=ok'};
  assert.equal((await fetch(url)).status,401);assert.equal((await fetch(`${base}/bad`,{headers:cookieAuth})).status,400);let response=await fetch(url,{headers:cookieAuth});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal((await response.json()).data.message,'Body');assert.equal((await fetch(url,{method:'DELETE',headers:{...cookieAuth,'Content-Type':'application/json'},body:JSON.stringify({confirmation:'حذف'})})).status,403);
  const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:origin,'X-CSRF-Token':token,'Content-Type':'application/json'};
  assert.equal((await fetch(url,{method:'DELETE',headers,body:JSON.stringify({confirmation:'wrong'})})).status,400);allowed=false;assert.equal((await fetch(url,{method:'DELETE',headers,body:JSON.stringify({confirmation:'حذف'})})).status,403);allowed=true;visible=false;assert.equal((await fetch(url,{headers:cookieAuth})).status,404);assert.equal((await fetch(url,{method:'DELETE',headers,body:JSON.stringify({confirmation:'حذف'})})).status,404);visible=true;assert.equal((await fetch(url,{method:'DELETE',headers,body:JSON.stringify({confirmation:'حذف'})})).status,200);assert.deepEqual(calls.at(-1),['delete',actor,id,{confirmation:'حذف'}]);
 }finally{await new Promise(r=>server.close(r))}
});

test('visibility is shared by list, detail and deletion for sender, recipient, unrelated staff and Owner',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js');
 const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`,rows=[
  {id:id(1),audience:'targeted',sender:'sender',recipients:['recipient'],message:'sent privately'},
  {id:id(2),audience:'targeted',sender:'someone',recipients:['sender'],message:'received privately'},
  {id:id(3),audience:'targeted',sender:'someone',recipients:['other'],message:'unrelated private'},
  {id:id(4),audience:'public',sender:'someone',recipients:[],message:'broadcast'},
  {id:id(5),audience:'targeted',sender:'sender',recipients:['sender'],message:'sender and recipient'}
 ];let principal='sender',active=true,role='admin',grants=[],readSql=[];
 const scoped=(sql,args,hasId)=>{const owner=principal==='owner';if(owner){assert.match(sql,/1=1/);assert.equal(args.length,hasId?1:2)}else{assert.match(sql,/n\.sender_id=\? OR EXISTS/);assert.match(sql,/r\.user_id=\?/);assert.deepEqual(args.slice(1,3),[principal,principal])}return rows.filter(row=>owner||row.audience==='public'||row.sender===principal||row.recipients.includes(principal))};
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args=[]){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT u.id,u.display_name'))return [active?[{id:principal,senderName:principal}]:[]];if(sql.startsWith('SELECT role_id'))return [role==='user'?[]:[{role_id:role}]];if(sql.startsWith('SELECT permission'))return [grants.map(permission=>({permission}))];
  if(sql.startsWith('SELECT n.id,n.audience')||sql.startsWith('SELECT n.id FROM notifications')){readSql.push(sql);return [scoped(sql,args,true).filter(row=>row.id===args[0]).map(row=>({...row,senderName:row.sender,createdAt:'2026-01-01T00:00:00.000000'}))]}
  if(sql.startsWith('DELETE FROM notifications')){const index=rows.findIndex(row=>row.id===args[0]);rows.splice(index,1);return [{affectedRows:1}]};throw Error(sql)
 },async query(sql,args){readSql.push(sql);return [scoped(sql,args,false).slice().reverse().map(row=>({...row,senderName:row.sender,cursorTime:time}))]}};
 const service=createNotificationService({async getConnection(){return conn}}),as=()=>({userId:principal,sessionId:'session'});
 let page=await service.list(as(),null);assert.deepEqual(page.items.map(n=>n.id),[id(5),id(4),id(2),id(1)]);assert.equal((await service.detail(as(),id(1))).message,'sent privately');assert.equal((await service.detail(as(),id(2))).message,'received privately');await assert.rejects(service.detail(as(),id(3)),NotificationNotFoundError);
 // Viewing an earlier rejection does not depend on retaining a review grant.
 grants=['notifications:delete'];await assert.rejects(service.remove(as(),id(3),{confirmation:'حذف'}),NotificationNotFoundError);await service.remove(as(),id(1),{confirmation:'حذف'});await assert.rejects(service.detail(as(),id(1)),NotificationNotFoundError);
 principal='recipient';grants=[];await assert.rejects(service.detail(as(),id(1)),NotificationNotFoundError);principal='other';assert.equal((await service.detail(as(),id(3))).message,'unrelated private');principal='owner';page=await service.list(as(),null);assert.deepEqual(page.items.map(n=>n.id),[id(5),id(4),id(3),id(2)]);assert.equal((await service.detail(as(),id(3))).message,'unrelated private');await service.remove(as(),id(3),{confirmation:'حذف'});await assert.rejects(service.detail(as(),id(3)),NotificationNotFoundError);
 principal='sender';active=false;await assert.rejects(service.list(as(),null),NotificationAccessError);active=true;role='user';await assert.rejects(service.list(as(),null),NotificationAccessError);assert.ok(readSql.some(sql=>sql.includes('FOR UPDATE')));
});

test('private recipient identities are loaded only after notification authorization',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js'),id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';let audience='targeted',visible=true,recipientQueries=0,role='admin';
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id,u.display_name AS senderName'))return [[{id:'staff',senderName:'Sender'}]];
  if(sql.startsWith('SELECT role_id'))return [role==='admin'?[{role_id:'admin'}]:[]];
  if(sql.startsWith('SELECT permission'))return [[]];
  if(sql.startsWith('SELECT n.id,n.audience'))return [visible?[{id,audience,message:'Message',senderName:'Sender',createdAt:'2026-01-01'}]:[]];
  if(sql.startsWith('SELECT u.id,u.display_name AS displayName')){recipientQueries++;assert.deepEqual(args,[id]);assert.match(sql,/notification_recipients r JOIN users u ON u.id=r.user_id/);return [[{id:'recipient-1',displayName:'Recipient One',email:'must-not-leak'},{id:'recipient-2',displayName:'Recipient Two'}]]};throw Error(sql)
 }};const service=createNotificationService({async getConnection(){return conn}});
 const result=await service.detail(actor,id);assert.deepEqual(result.recipients,[{id:'recipient-1',displayName:'Recipient One'},{id:'recipient-2',displayName:'Recipient Two'}]);assert.equal(recipientQueries,1);
 visible=false;await assert.rejects(service.detail(actor,id),NotificationNotFoundError);assert.equal(recipientQueries,1);visible=true;audience='public';assert.equal((await service.detail(actor,id)).recipients,null);assert.equal(recipientQueries,1);role='user';await assert.rejects(service.detail(actor,id),NotificationAccessError);assert.equal(recipientQueries,1);
});

test('private permission notices expose their title without changing historical targeted messages',async()=>{
 const prefix='metalearn-private-notification:v1:',entries=[{id:'1',audience:'targeted',message:prefix+JSON.stringify({title:'مجوز جدید',body:'مجوز جدید: podcasts:approve'}),senderName:'Owner'},{id:'2',audience:'targeted',message:'پادکست رد شد',senderName:'Owner'},{id:'3',audience:'targeted',message:'metalearn-notification:v1:{"title":"legacy","body":"keep"}',senderName:'Owner'},{id:'4',audience:'targeted',message:prefix+'not-json',senderName:'Owner'}];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.startsWith('SELECT user_id AS id'))return [[{id:'staff'}]];if(sql.startsWith('SELECT u.id,u.display_name'))return [[{id:'staff',senderName:'Owner'}]];throw Error(sql)},async query(){return [entries]}};
 const page=await createNotificationService({async getConnection(){return conn}}).list(actor,null);assert.deepEqual(page.items.map(n=>n.title),['مجوز جدید',null,null,null]);assert.ok(page.items.every(n=>!('message' in n)));
});

test('read receipts are per account, idempotent and use the same visibility as inbox',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js');
 const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';let who='alice',active=true,roles='admin',writes=0;const reads=new Set(),rows=[{id:a,audience:'public',sender:'owner',recipient:'',message:'public',senderName:'Owner'},{id:b,audience:'targeted',sender:'owner',recipient:'bob',message:'private',senderName:'Owner'}];
 const visible=()=>rows.filter(r=>who==='owner'||r.audience==='public'||r.sender===who||r.recipient===who);
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT u.id,u.display_name AS senderName'))return [active?[{id:who,senderName:who}]:[]];if(sql.startsWith('SELECT role_id'))return [roles==='user'?[]:[{role_id:roles}]];if(sql.startsWith('SELECT permission'))return [[]];
  if(sql.startsWith('SELECT COUNT(*) AS total FROM notifications')){assert.match(sql,/NOT EXISTS \(SELECT 1 FROM notification_reads/);assert.equal(args.at(-1),who);return [[{total:visible().filter(r=>!reads.has(`${who}:${r.id}`)).length}]]}
  if(sql.startsWith('SELECT n.id FROM notifications')){assert.match(sql,/FOR UPDATE/);return [visible().filter(r=>r.id===args[0])]}
  if(sql.startsWith('INSERT INTO notification_reads')){assert.match(sql,/ON DUPLICATE KEY UPDATE/);writes++;reads.add(`${args[1]}:${args[0]}`);return [{}]}
  if(sql.startsWith('SELECT n.id,n.audience'))return [visible().filter(r=>r.id===args[0]).map(r=>({...r,createdAt:'2026-01-01'}))];throw Error(sql)
 },async query(sql,args){assert.match(sql,/notification_reads nr/);assert.equal(args[0],who);return [visible().map(r=>({...r,isRead:reads.has(`${who}:${r.id}`)?1:0,cursorTime:time}))]}};
 const service=createNotificationService({async getConnection(){return conn}}),actor=()=>({userId:who,sessionId:'session'});
 assert.equal((await service.unreadCount(actor())).count,1);assert.equal((await service.list(actor(),null)).items[0].isRead,false);await service.detail(actor(),a);assert.equal((await service.unreadCount(actor())).count,1);
 await assert.rejects(service.markRead(actor(),b),NotificationNotFoundError);assert.equal(writes,0);await service.markRead(actor(),a);await service.markRead(actor(),a);assert.equal((await service.unreadCount(actor())).count,0);assert.equal((await service.list(actor(),null)).items[0].isRead,true);assert.equal(reads.size,1);
 who='bob';assert.equal((await service.unreadCount(actor())).count,2);await service.markRead(actor(),b);assert.equal((await service.unreadCount(actor())).count,1);who='owner';assert.equal((await service.unreadCount(actor())).count,2);await service.markRead(actor(),b);assert.equal((await service.unreadCount(actor())).count,1);who='alice';assert.equal((await service.unreadCount(actor())).count,0);active=false;await assert.rejects(service.markRead(actor(),a),NotificationAccessError);active=true;roles='user';await assert.rejects(service.unreadCount(actor()),NotificationAccessError);
});

test('read HTTP endpoints require authentication, CSRF and strict input',async()=>{
 const auth=createAuthorization(async token=>token==='ok'?{user:{id:'staff'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false),id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',calls=[];
 const notifications={async unreadCount(a){calls.push(['count',a]);return {count:3}},async markRead(a,key){calls.push(['read',a,key]);return {read:true}}};const origin='http://localhost:3000',server=createApp([origin],{authorization:auth,notifications}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const base=`http://127.0.0.1:${server.address().port}/api/v1/notifications`,cookieAuth={Cookie:'metalearn-access=ok'};assert.equal((await fetch(`${base}/unread-count`)).status,401);let response=await fetch(`${base}/unread-count`,{headers:cookieAuth});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal((await response.json()).data.count,3);assert.equal((await fetch(`${base}/${id}/read`,{method:'POST',headers:{...cookieAuth,'Content-Type':'application/json'},body:'{}'})).status,403);
 const csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:origin,'X-CSRF-Token':token,'Content-Type':'application/json'};
 assert.equal((await fetch(`${base}/${id}/read`,{method:'POST',headers,body:'{"extra":1}'})).status,400);assert.equal((await fetch(`${base}/invalid/read`,{method:'POST',headers,body:'{}'})).status,400);response=await fetch(`${base}/${id}/read`,{method:'POST',headers,body:'{}'});assert.equal(response.status,200);assert.deepEqual(calls.at(-1),['read',actor,id]);
 }finally{await new Promise(r=>server.close(r))}
});

test('admin appointment cutoff is enforced consistently for list, unread, detail, read and delete',async()=>{
 const {NotificationNotFoundError}=await import('../dist/modules/notifications/services/notification-service.js');
 const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
 const rows=[{id:id(1),createdAt:'2026-12-20 10:00:00.122',audience:'public',message:'before'},{id:id(2),createdAt:'2026-12-20 10:00:00.123',audience:'public',message:'at'},{id:id(3),createdAt:'2026-12-20 10:00:00.124',audience:'targeted',message:'after'}];
 let since='2026-12-20 10:00:00.123',owner='owner',role='admin',writes=0;const checked=[];
 const filter=(sql)=>{if(owner==='staff'){assert.doesNotMatch(sql,/SELECT a.created_at/);return rows}if(role==='admin'){assert.match(sql,/n\.created_at >= \(SELECT a\.created_at FROM user_role_assignments a WHERE a\.user_id=\? AND a\.role_id='admin'\)/);checked.push(sql);return rows.filter(row=>row.createdAt>=since)}assert.doesNotMatch(sql,/SELECT a.created_at/);return rows};
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:owner}]];
  if(sql.startsWith('SELECT u.id,u.display_name'))return [[{id:'staff',senderName:'Staff'}]];
  if(sql.startsWith('SELECT role_id'))return [[{role_id:role}]];
  if(sql.startsWith('SELECT permission'))return [[{permission:'notifications:delete'}]];
  if(sql.startsWith('SELECT COUNT(*)'))return [[{total:filter(sql).length}]];
  if(sql.startsWith('SELECT n.id'))return [filter(sql).filter(row=>row.id===args[0]).map(row=>({...row,senderName:'Sender'}))];
  if(sql.startsWith('SELECT u.id,u.display_name AS displayName'))return [[]];
  if(sql.startsWith('INSERT INTO notification_reads')||sql.startsWith('DELETE FROM notifications')){writes++;return [{affectedRows:1}]}
  throw Error(sql)
 },async query(sql){return [filter(sql).map(row=>({...row,senderName:'Sender',cursorTime:row.createdAt}))]}};
 const service=createNotificationService({async getConnection(){return conn}});
 assert.deepEqual((await service.list(actor,null)).items.map(row=>row.id),[id(2),id(3)]);assert.equal((await service.unreadCount(actor)).count,2);
 for(const fn of [()=>service.detail(actor,id(1)),()=>service.markRead(actor,id(1)),()=>service.remove(actor,id(1),{confirmation:'حذف'})])await assert.rejects(fn,NotificationNotFoundError);
 assert.equal(writes,0);assert.equal((await service.detail(actor,id(2))).message,'at');await service.markRead(actor,id(2));await service.remove(actor,id(2),{confirmation:'حذف'});assert.equal(writes,2);
 since='2026-12-20 10:00:00.124';assert.deepEqual((await service.list(actor,null)).items.map(row=>row.id),[id(3)]);
 role='teacher';assert.equal((await service.list(actor,null)).items.length,3);owner='staff';assert.equal((await service.list(actor,null)).items.length,3);assert.ok(checked.length>=8);
});
