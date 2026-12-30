import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccessManagement } from '../dist/modules/authorization/services/access-management.js';
import { DEFAULT_ADMIN_PERMISSIONS } from '../dist/modules/authorization/policies/catalog.js';

const owner = '11111111-1111-4111-8111-111111111111', target = '22222222-2222-4222-8222-222222222222', sessionId = '33333333-3333-4333-8333-333333333333';
const actor = { userId: owner, sessionId };
function fakeDatabase() {
  let state = { ownerActive: true, status: 'active', roles: ['user', 'teacher'], version: null, grants: [], audit: [], notifications: [], recipients: [] }, failAudit = false, failNotification = false;
  return {
    get state() { return structuredClone(state); }, setOwnerActive(v) { state.ownerActive = v; }, addLegacyGrant(v) { state.grants.push(v); }, setFailAudit(v) { failAudit = v; }, setFailNotification(v) { failNotification = v; },
    async getConnection() {
      let draft;
      return {
        async beginTransaction() { draft = structuredClone(state); },
        async commit() { state = draft; }, async rollback() {}, release() {},
        async execute(sql, args) {
          if (sql.startsWith('SELECT p.user_id')) return [draft.ownerActive && args[0] === owner && args[1] === sessionId ? [{ id: owner, senderName:'Owner Name' }] : []];
          if (sql.startsWith('SELECT id, display_name')) return [args[0] === target ? [{ id: target, display_name: 'Test', account_status: draft.status }] : []];
          if (sql.startsWith('SELECT user_id AS id FROM user_role_assignments')) return [draft.roles.includes('admin') ? [{ id: target }] : []];
          if (sql.startsWith('SELECT user_id AS id FROM admin_access')) return [draft.version !== null ? [{ id: target }] : []];
          if (sql.startsWith('SELECT a.version FROM admin_access')) return [draft.version !== null && draft.roles.includes('admin') ? [{ version: draft.version }] : []];
          if (sql.startsWith('SELECT permission FROM admin_permission_grants')) return [draft.grants.map(permission => ({ permission }))];
          if (sql.startsWith('INSERT INTO user_role_assignments')) { draft.roles.push('admin'); return [{}]; }
          if (sql.startsWith('INSERT INTO admin_access')) { draft.version = args[1]; return [{}]; }
          if (sql.startsWith('INSERT INTO admin_permission_grants')) { draft.grants.push(args[1]); return [{}]; }
          if (sql.startsWith('DELETE FROM admin_permission_grants')) { draft.grants = sql.includes('permission NOT IN') ? draft.grants.filter(permission=>args.slice(1).includes(permission)) : []; return [{}]; }
          if (sql.startsWith('DELETE FROM admin_access')) { draft.version = null; return [{}]; }
          if (sql.startsWith('DELETE FROM user_role_assignments')) { draft.roles = draft.roles.filter(r => r !== 'admin'); return [{}]; }
          if (sql.startsWith('UPDATE admin_access')) { draft.version = args[0]; return [{}]; }
          if (sql.startsWith('INSERT INTO notifications')) { if(failNotification)throw Error('notification unavailable'); draft.notifications.push({id:args[0],senderId:args[1],senderName:args[2],message:args[3]});return [{}]; }
          if (sql.startsWith('INSERT INTO notification_recipients')) { if(failNotification)throw Error('notification unavailable');draft.recipients.push({id:args[0],userId:args[1]});return [{}]; }
          if (sql.startsWith('INSERT INTO access_audit')) { if (failAudit) throw Error('audit unavailable'); draft.audit.push({ action: args[3], changes: JSON.parse(args[4]), reason: args[5] }); return [{}]; }
          throw Error(`unexpected SQL ${sql}`);
        }
      };
    }
  };
}

test('appointment and versioned updates require confirmation before last-grant removal', async () => {
  const db = fakeDatabase(), access = createAccessManagement(db);
  const initial = await access.appoint(actor, target, null);
  assert.match(initial.version, /^[0-9a-f-]{36}$/); assert.deepEqual(initial.permissions, DEFAULT_ADMIN_PERMISSIONS);
  assert.ok(db.state.roles.includes('admin')); assert.equal(db.state.audit.length, 1);
  await assert.rejects(() => access.appoint(actor, target, null), { code: 'CONFLICT' });
  await assert.rejects(() => access.update(actor, target, initial.version, [], false, null), { code: 'CONFIRM_REQUIRED' });
  assert.equal(db.state.audit.length, 1);
  const updated = await access.update(actor, target, initial.version, ['courses:read'], false, 'نیاز کاری');
  assert.equal(db.state.audit.at(-1).reason, 'نیاز کاری');
  assert.notEqual(updated.version, initial.version); assert.deepEqual(db.state.grants, ['courses:read']);
  await assert.rejects(() => access.update(actor, target, initial.version, [], true, null), { code: 'CONFLICT' });
  assert.equal((await access.update(actor, target, updated.version, [], true, null)), null);
  assert.deepEqual(db.state.roles, ['user', 'teacher']); assert.deepEqual(db.state.grants, []);
  assert.equal(db.state.audit.at(-1).action, 'admin_removed');
  const reassigned = await access.appoint(actor, target, null);
  assert.notEqual(reassigned.version, initial.version);
  await assert.rejects(() => access.update(actor, target, initial.version, [], true, null), { code: 'CONFLICT' });
  await assert.rejects(() => access.update(actor, target, reassigned.version, ['unknown:permission'], false, null), { code: 'BAD_REQUEST' });
});

test('legacy article read grant is ignored but preserved during ordinary updates', async () => {
  const db=fakeDatabase(),access=createAccessManagement(db),initial=await access.appoint(actor,target,null);
  db.addLegacyGrant('articles:read');
  const updated=await access.update(actor,target,initial.version,['articles:update'],false,null);
  assert.deepEqual(updated.permissions,['articles:update']);
  assert.deepEqual(db.state.grants,['articles:read','articles:update']);
  await access.update(actor,target,updated.version,[],true,null);
  assert.deepEqual(db.state.grants,[]);
});

test('transaction rechecks owner and rolls back when audit write fails', async () => {
  const db = fakeDatabase(), access = createAccessManagement(db);
  db.setOwnerActive(false); await assert.rejects(() => access.appoint(actor, target, null), { code: 'UNAUTHORIZED' });
  db.setOwnerActive(true); db.setFailAudit(true);
  await assert.rejects(() => access.appoint(actor, target, null), /audit unavailable/);
  assert.deepEqual(db.state.roles, ['user', 'teacher']); assert.equal(db.state.version, null); assert.deepEqual(db.state.grants, []);
});


test('admin list is minimal and admin detail independently returns current grants and appointment date', async () => {
  const appointedAt='2026-12-20T20:29:00.123000'; let query,argumentsUsed,detailQuery,grantCalls=0,exists=true,ownerActive=true;
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},
    async query(sql,args){query=sql;argumentsUsed=args;return [[{id:target,display_name:'Test',permission_count:1}]]},
    async execute(sql,args){
      if(sql.startsWith('SELECT p.user_id'))return [ownerActive?[{id:owner}]:[]];
      if(sql.startsWith('SELECT u.id, u.display_name, a.version')){detailQuery=sql;assert.deepEqual(args,[target]);return [exists?[{id:target,display_name:'Test',version:sessionId,appointed_at:appointedAt}]:[]]}
      if(sql.startsWith('SELECT permission FROM admin_permission_grants')){grantCalls++;return [[{permission:'users:read'}]]}
      throw Error(`unexpected query ${sql}`);
    }};
  const access=createAccessManagement({async getConnection(){return conn}});
  const list=await access.list(actor,7,null);
  assert.match(query,/COUNT\(\*\)/); assert.doesNotMatch(query,/a\.version/);assert.match(query,/ORDER BY a\.created_at DESC, u\.id DESC/); assert.deepEqual(argumentsUsed,[8]);
  assert.deepEqual(list.items,[{userId:target,displayName:'Test',permissionCount:1}]);assert.equal(grantCalls,0);
  assert.deepEqual(await access.detail(actor,target),{userId:target,displayName:'Test',version:sessionId,appointedAt,permissions:['users:read']});assert.match(detailQuery,/DATE_FORMAT\(a\.created_at/);assert.equal(grantCalls,1);
  exists=false;await assert.rejects(access.detail(actor,target),{code:'NOT_FOUND'});ownerActive=false;await assert.rejects(access.detail(actor,target),{code:'UNAUTHORIZED'});
});

test('audit list is paged and minimal; owner-only detail fetches changes independently', async () => {
  let active=true,found=true,querySql,queryArgs,detailSql;
  const now=new Date('2026-12-20T12:00:00.000Z');
  const item={id:sessionId,action:'account_suspended',createdAt:'2026-12-20T12:00:00.000000'};
  const detailItem={...item,actorId:owner,targetId:target,actorName:'مالک',targetName:'کاربر'};
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},
    async query(sql,args){querySql=sql;queryArgs=args;return [[{...item,cursorCreatedAt:now},{...item,id:target,cursorCreatedAt:now}]]},
    async execute(sql,args){if(sql.startsWith('SELECT p.user_id'))return [active?[{id:owner}]:[]];detailSql=sql;assert.deepEqual(args,[sessionId]);return [found?[{...detailItem,changes:'{"from":"active","to":"suspended"}',reason:null}]:[]]}};
  const access=createAccessManagement({async getConnection(){return conn}});
  const page=await access.audit(actor,1,null);
  assert.deepEqual(queryArgs,[2]);assert.doesNotMatch(querySql,/a\.changes|a\.reason|actor_id|target_id|JOIN users/);assert.match(querySql,/DATE_FORMAT\(a\.created_at/);assert.deepEqual(page.items,[item]);assert.ok(page.nextCursor);
  await access.audit(actor,1,page.nextCursor);assert.match(querySql,/a\.created_at < \?/);assert.equal(queryArgs.length,4);
  const detail=await access.auditDetail(actor,sessionId);assert.deepEqual(detail.changes,{from:'active',to:'suspended'});assert.equal(detail.actorName,'مالک');assert.equal(detail.targetName,'کاربر');assert.match(detailSql,/WHERE a\.id=\?/);
  found=false;await assert.rejects(access.auditDetail(actor,sessionId),{code:'NOT_FOUND'});active=false;await assert.rejects(access.auditDetail(actor,sessionId),{code:'UNAUTHORIZED'});
});

test('staff roster and audit transaction recheck grants, active session and privileged scope', async () => {
  let grants = new Set(['admins:read','access-audit:read']), validSession=true, ownerExists=true, lastSql='', lastArgs=[], dataQueries=0;
  const other='44444444-4444-4444-8444-444444444444';
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},
    async execute(sql,args){
      if(sql.startsWith('SELECT user_id AS id FROM platform_owner')) return [ownerExists?[{id:owner}]:[]];
      if(sql.includes('JOIN admin_permission_grants g')) { assert.match(sql,/s\.status='active'/);assert.match(sql,/account_status='active'/);assert.match(sql,/FOR UPDATE/);return [validSession&&grants.has(args[1])?[{id:target}]:[]]; }
      if(sql.includes('FROM admin_access a JOIN users')) {dataQueries++;lastSql=sql;lastArgs=args;return [args[0] === other ? [{id:other,display_name:'Other',appointed_at:'2026-01-01T00:00:00.000000'}] : []];}
      if(sql.includes('FROM access_audit a JOIN users')){dataQueries++;return [[{id:sessionId,actorName:'Owner',targetName:'Admin',changes:'{"permissions":["users:read"]}',reason:null}]];}
      throw Error(`unexpected ${sql}`);
    },
    async query(sql,args){lastSql=sql;lastArgs=args;dataQueries++;if(sql.includes('FROM admin_access a'))return [[{id:other,display_name:'Other'}]];return [[]];}
  };
  const access=createAccessManagement({async getConnection(){return conn}}), staff={userId:target,sessionId};
  const result=await access.staffList(staff,7,null);
  assert.match(lastSql,/NOT EXISTS \(SELECT 1 FROM platform_owner/);assert.match(lastSql,/u\.id<>\?/);assert.doesNotMatch(lastSql,/permission_count|contacts|email|phone/);assert.deepEqual(lastArgs,[target,8]);assert.match(lastSql,/ORDER BY a\.created_at DESC, u\.id DESC/);
  assert.deepEqual(result.items,[{userId:other,displayName:'Other'}]);
  const detail=await access.staffDetail(staff,other);assert.equal(detail.displayName,'Other');assert.deepEqual(lastArgs,[other,target]);assert.match(lastSql,/NOT EXISTS/);assert.doesNotMatch(lastSql,/permission_count|contacts|email|phone/);
  await assert.rejects(access.staffDetail(staff,owner),{code:'NOT_FOUND'});await assert.rejects(access.staffDetail(staff,target),{code:'NOT_FOUND'});
  assert.deepEqual((await access.audit(staff,7,null,true)).items,[]); const report=await access.auditDetail(staff,sessionId,true);assert.equal(report.actorName,'Owner');
  grants.delete('access-audit:read');const before=dataQueries;await assert.rejects(access.audit(staff,7,null,true),{code:'UNAUTHORIZED'});await assert.rejects(access.auditDetail(staff,sessionId,true),{code:'UNAUTHORIZED'});assert.equal(dataQueries,before);
  validSession=false;await assert.rejects(access.staffList(staff,7,null),{code:'UNAUTHORIZED'});validSession=true;ownerExists=false;await assert.rejects(access.staffList(staff,7,null),{code:'UNAUTHORIZED'});
});

test('retired podcast grants do not grant new access or block an existing admin', async()=>{
  const {createAccessManagement}=await import('../dist/modules/authorization/services/access-management.js');
  const pool={async execute(){return [[{permission:'articles:read'},{permission:'podcasts:read'},{permission:'podcasts:all:read'},{permission:'comments:podcasts:review'},{permission:'podcasts:update'}]]}};
  assert.deepEqual(await createAccessManagement(pool).effective({userId:'admin',sessionId:'session'}),['podcasts:update']);
  pool.execute=async()=>[[{permission:'unexpected:permission'}]];
  await assert.rejects(createAccessManagement(pool).effective({userId:'admin',sessionId:'session'}));
});

test('admin rosters page by appointment time and ID without exposing cursor fields',async()=>{
  const time='2026-12-20 10:00:00.123000',older='2026-12-19 10:00:00.123000';
  const rows=Array.from({length:10},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,display_name:`Admin ${i+1}`,permission_count:2,cursor_created:i<8?time:older}));let sqlLast,argsLast;
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.startsWith('SELECT p.user_id'))return [[{id:owner}]];if(sql.startsWith('SELECT user_id AS id'))return [[{id:owner}]];if(sql.includes('JOIN admin_permission_grants'))return [[{id:target}]];throw Error(sql)},async query(sql,args){sqlLast=sql;argsLast=args;const cursor=sql.includes('a.created_at < ?')?{time:args.at(-4),id:args.at(-2)}:null;return [[...rows].sort((a,b)=>b.cursor_created.localeCompare(a.cursor_created)||b.id.localeCompare(a.id)).filter(row=>!cursor||row.cursor_created<cursor.time||(row.cursor_created===cursor.time&&row.id<cursor.id)).slice(0,args.at(-1))]}};
  const access=createAccessManagement({async getConnection(){return conn}});
  for(const list of [(after)=>access.list(actor,7,after),(after)=>access.staffList({userId:target,sessionId},7,after)]){
    const first=await list(null);assert.equal(first.items.length,7);assert.equal(first.items[0].displayName,'Admin 8');assert.equal(first.items[6].displayName,'Admin 2');assert.equal(first.items[0].cursor_created,undefined);
    const next=await list(first.nextCursor);assert.match(sqlLast,/a.created_at < \?/);assert.equal(argsLast.at(-4),time);assert.deepEqual(next.items.map(x=>x.displayName),['Admin 1','Admin 10','Admin 9']);assert.equal(next.nextCursor,null);
    await assert.rejects(list('bad'),{code:'BAD_REQUEST'});
  }
});

test('newly delegated permissions produce one atomic private notification for that admin only',async()=>{
 const db=fakeDatabase(),access=createAccessManagement(db),initial=await access.appoint(actor,target,null);
 assert.equal(db.state.notifications.length,0); // Initial default appointment is not a manual grant change.
 let update=await access.update(actor,target,initial.version,[...initial.permissions,'podcasts:approve','notifications:delete'],false,null);
 let state=db.state;assert.equal(state.notifications.length,1);assert.deepEqual(state.recipients,[{id:state.notifications[0].id,userId:target}]);assert.equal(state.notifications[0].senderId,owner);assert.equal(state.notifications[0].senderName,'Owner Name');
 const prefix='metalearn-private-notification:v1:';assert.ok(state.notifications[0].message.startsWith(prefix));let contents=JSON.parse(state.notifications[0].message.slice(prefix.length));assert.equal(contents.title,'مجوز جدید');assert.match(contents.body,/podcasts:approve/);assert.match(contents.body,/notifications:delete/);assert.doesNotMatch(contents.body,/courses:read/);
 const same=await access.update(actor,target,update.version,update.permissions,false,null);assert.equal(same.version,update.version);assert.equal(db.state.notifications.length,1);
 update=await access.update(actor,target,update.version,update.permissions.filter(p=>p!=='podcasts:approve'),false,null);assert.equal(db.state.notifications.length,1);
 const before=db.state;db.setFailNotification(true);await assert.rejects(access.update(actor,target,update.version,[...update.permissions,'podcasts:approve'],false,null),/notification unavailable/);assert.deepEqual(db.state,before);db.setFailNotification(false);
 db.setFailAudit(true);await assert.rejects(access.update(actor,target,update.version,[...update.permissions,'podcasts:approve'],false,null),/audit unavailable/);assert.deepEqual(db.state,before);db.setFailAudit(false);
 update=await access.update(actor,target,update.version,[...update.permissions,'podcasts:approve'],false,null);assert.equal(db.state.notifications.length,2);assert.equal(db.state.recipients.length,2);contents=JSON.parse(db.state.notifications[1].message.slice(prefix.length));assert.match(contents.body,/podcasts:approve/);assert.doesNotMatch(contents.body,/notifications:delete/);
 const final=db.state;await assert.rejects(access.update(actor,target,initial.version,['podcasts:delete'],false,null),{code:'CONFLICT'});db.setOwnerActive(false);await assert.rejects(access.update(actor,target,update.version,['podcasts:delete'],false,null),{code:'UNAUTHORIZED'});assert.deepEqual(db.state.notifications,final.notifications);
});


test('retired comment grant is excluded from catalog and effective grants without granting podcast access',async()=>{
 const {ADMIN_PERMISSIONS,normalizeAdminPermissions}=await import('../dist/modules/authorization/policies/catalog.js');assert.ok(!ADMIN_PERMISSIONS.includes('comments:podcasts:review'));assert.ok(ADMIN_PERMISSIONS.includes('podcasts:update'));assert.equal(normalizeAdminPermissions(['comments:podcasts:review']),null);
 const pool={async execute(){return [[{permission:'comments:podcasts:review'}]]}};assert.deepEqual(await createAccessManagement(pool).effective({userId:'admin',sessionId:'session'}),[]);
});


test('independent comment moderation is opt-in and legacy grants remain retired',async()=>{
 const {ADMIN_PERMISSIONS,DEFAULT_ADMIN_PERMISSIONS,normalizeAdminPermissions}=await import('../dist/modules/authorization/policies/catalog.js');
 assert.ok(ADMIN_PERMISSIONS.includes('comments:podcasts:moderate'));assert.ok(!DEFAULT_ADMIN_PERMISSIONS.includes('comments:podcasts:moderate'));assert.deepEqual(normalizeAdminPermissions(['comments:podcasts:moderate']),['comments:podcasts:moderate']);
 const pool={async execute(){return [[{permission:'comments:podcasts:review'},{permission:'comments:podcasts:moderate'}]]}};assert.deepEqual(await createAccessManagement(pool).effective({userId:'admin',sessionId:'session'}),['comments:podcasts:moderate']);
});

test('owner grants and revokes comment moderation independently with audit',async()=>{
 const db=fakeDatabase(),access=createAccessManagement(db),initial=await access.appoint(actor,target,null);
 assert.ok(!initial.permissions.includes('comments:podcasts:moderate'));
 const added=await access.update(actor,target,initial.version,[...initial.permissions,'comments:podcasts:moderate'],false,null);
 assert.ok(db.state.grants.includes('comments:podcasts:moderate'));assert.ok(!db.state.grants.includes('podcasts:update'));
 assert.ok(JSON.stringify(db.state.audit.at(-1).changes).includes('comments:podcasts:moderate'));
 await access.update(actor,target,added.version,initial.permissions,false,null);
 assert.ok(!db.state.grants.includes('comments:podcasts:moderate'));
 await assert.rejects(access.update({userId:target,sessionId},target,added.version,['comments:podcasts:moderate'],false,null),{code:'UNAUTHORIZED'});
});
