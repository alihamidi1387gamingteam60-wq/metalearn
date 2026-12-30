import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPodcastListService} from '../dist/modules/cms/content/podcasts/services/podcast-list-service.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createApp} from '../dist/app.js';

const actor={userId:'actor',sessionId:'session'};
test('podcast list rechecks active session and independent grants and limits revision visibility',async()=>{
  let grants=new Set(),owner=false,active=true,queryCount=0,sql='',args=[];
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(q,a){
    if(q.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(q.includes('SELECT p.user_id FROM platform_owner'))return [owner&&active?[{user_id:'owner'}]:[]];
    if(q.includes('JOIN admin_permission_grants g'))return [active&&grants.has(a[0])?[{id:'actor'}]:[]];
    throw Error('unexpected authorization query');
  },async query(q,a){if(q.includes('COUNT(*)')){assert.match(q,/FROM podcast_publications/);assert.doesNotMatch(q,/working/);return [[{total:42}]]}queryCount++;sql=q;args=a;return [[{id:'1',title:'Title',authorName:'Author',status:'pending',feedback:'private',audioKey:'secret'}]]}};
  const service=createPodcastListService({async getConnection(){return conn}});
  for(const view of ['mine','working','queue','all','related'])await assert.rejects(service.list(actor,view,null));assert.equal(queryCount,0);
  grants.add('podcasts:update');let page=await service.list(actor,'mine',null);assert.match(sql,/JOIN podcast_publications/);assert.match(sql,/p.author_id=\?/);assert.deepEqual(args,['actor',8]);assert.equal(page.items[0].audioKey,undefined);assert.equal(page.totalPublished,42);
  await service.list(actor,'related',null,'50%_x=');assert.match(sql,/r.title LIKE/);assert.match(sql,/r.description LIKE/);assert.deepEqual(args,['%50=%=_x==%','%50=%=_x==%',8]);await service.list(actor,'related',null);assert.match(sql,/JOIN podcast_publications/);assert.doesNotMatch(sql,/JOIN podcast_working_copies/);assert.deepEqual(args,[8]);await service.list(actor,'all',null);
  await service.list(actor,'working',null);assert.match(sql,/w.feedback/);assert.match(sql,/p.author_id=\?/);await assert.rejects(service.list(actor,'queue',null));
  grants.clear();grants.add('podcasts:approve');await service.list(actor,'queue',null);assert.match(sql,/p.author_id<>\?/);assert.match(sql,/w.status='pending'/);assert.match(sql,/NULL AS feedback/);await assert.rejects(service.list(actor,'all',null));
  grants.clear();grants.add('podcasts:update');await service.list(actor,'all',null);assert.match(sql,/JOIN podcast_publications/);assert.doesNotMatch(sql,/JOIN podcast_working_copies/);assert.deepEqual(args,[8]);
  await service.list(actor,'all',null,'50%_x=');assert.match(sql,/r.title LIKE/);assert.match(sql,/r.description LIKE/);assert.deepEqual(args,['%50=%=_x==%','%50=%=_x==%',8]);
  active=false;await assert.rejects(service.list(actor,'all',null));active=true;owner=true;grants.clear();for(const view of ['mine','working','queue','all','related'])await service.list(actor,view,null);
});
test('podcast endpoints require a live principal, validate inputs and do not cache',async()=>{
  let valid=true;const calls=[];
  const authorization=createAuthorization(async token=>valid&&token==='ok'?{user:{id:'actor'},sessionId:'session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
  const podcastList={async list(...args){calls.push(args);return {items:[],nextCursor:null}},async countQueue(a){assert.deepEqual(a,actor);return 12}};
  const server=createApp([],{authorization,podcastList}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const get=path=>fetch(`http://127.0.0.1:${server.address().port}/api/v1/admin/podcasts/${path}`,{headers:{Cookie:'metalearn-access=ok'}});
    let response=await get('queue');assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls[0],[actor,'queue',null,'']);
    assert.equal((await get('other')).status,400);assert.equal((await get('queue?after=bad')).status,400);assert.equal((await get('queue?extra=1')).status,400);assert.equal(calls.length,1);assert.equal((await get('all?q='+encodeURIComponent('x'.repeat(101)))).status,400);await get('all?q=hello');assert.deepEqual(calls[1],[actor,'all',null,'hello']);
    response=await get('queue/count');assert.equal(response.status,200);assert.equal((await response.json()).data.count,12);assert.equal(response.headers.get('cache-control'),'private, no-store');
    valid=false;assert.equal((await get('queue/count')).status,401);assert.equal((await get('queue')).status,401);
  } finally {await new Promise(resolve=>server.close(resolve));}
});

test('podcast views use a seven-item page with an eighth item only as next cursor sentinel',async()=>{
  const {listPodcastMetadata}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js');
  let limit;const rows=Array.from({length:8},(_,i)=>({id:`id-${i}`,title:`Title ${i}`,authorName:'Author',status:'published',feedback:null,sortCreated:'2026-12-20 14:22:30.123000'}));const conn={async query(sql,args){limit=args.at(-1);assert.match(sql,/ORDER BY (?:p.created_at|r.created_at) DESC, p.id DESC LIMIT/);return [rows]}};
  for(const view of ['all','mine','queue','working']){const result=await listPodcastMetadata(conn,view,'actor',null);assert.equal(limit,8);assert.equal(result.items.length,7);assert.equal(result.nextCursor,'2026-12-20 14:22:30.123000~id-6')}
});

test('podcast views use descending revision or creation-time and id keysets, including ties and a deleted anchor',async()=>{
  const {listPodcastMetadata}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js');
  const {podcastListQuery}=await import('../dist/modules/cms/content/podcasts/validators/podcast-list-validators.js');
  const time='2026-12-20 10:00:00.123000';
  let rows=Array.from({length:10},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,title:`Item ${i+1}`,authorName:'Author',status:'published',feedback:null,sortCreated:i<8?time:'2026-12-19 10:00:00.123000'}));
  const conn={async query(sql,args){assert.match(sql,/ORDER BY (?:p.created_at|r.created_at) DESC, p.id DESC LIMIT/);let cursor=null;if(sql.includes(' < ? OR (')){assert.match(sql,/ = \? AND p.id < \?/);cursor={created:args.at(-4),id:args.at(-2)};assert.equal(args.at(-3),cursor.created)}const sorted=[...rows].sort((a,b)=>b.sortCreated.localeCompare(a.sortCreated)||b.id.localeCompare(a.id));return [sorted.filter(row=>!cursor||row.sortCreated<cursor.created||(row.sortCreated===cursor.created&&row.id<cursor.id)).slice(0,8)]}};
  for(const view of ['all','mine','working','queue','related']){const first=await listPodcastMetadata(conn,view,'actor',null);assert.equal(first.items.length,7);assert.equal(first.items[0].title,'Item 8');assert.equal(first.items[6].title,'Item 2');assert.equal(podcastListQuery.validate({after:first.nextCursor}).error,undefined);const anchor=first.items[6].id,old=rows;rows=rows.filter(row=>row.id!==anchor);const second=await listPodcastMetadata(conn,view,'actor',first.nextCursor);assert.deepEqual(second.items.map(item=>item.title),['Item 1','Item 10','Item 9']);rows=old}
  for(const after of ['bad','2026-02-31 10:00:00.123000~11111111-1111-4111-8111-111111111111','2026-12-20 10:00:00.123000~bad'])assert.ok(podcastListQuery.validate({after}).error);
});

test('admin list HTTP path enforces current grants and session even when the page was already opened',async()=>{
  let active=true,granted=true,dbFailure=false,queries=0;
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(sql.includes('SELECT p.user_id FROM platform_owner'))return [[]];
    if(sql.includes('JOIN admin_permission_grants g')){assert.ok(['podcasts:update','podcasts:edit-others'].includes(args[0]));assert.deepEqual(args.slice(1),['admin','session']);return [active&&granted&&args[0]==='podcasts:update'?[{id:'admin'}]:[]]}
    throw Error(sql);
  },async query(sql){queries++;if(dbFailure)throw Error('database unavailable');if(sql.includes('COUNT(*)'))return [[{total:1}]];return [[{id:'podcast',title:'Published',authorId:'author',authorName:'Author',status:'published',feedback:null,sortCreated:'2026-12-20 10:00:00.123000'}]]}};
  const pool={async getConnection(){return conn}};
  const authorization=createAuthorization(async token=>token==='ok'?{user:{id:'admin'},sessionId:'session',roles:['user','admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
  const server=createApp([],{authorization,podcastList:createPodcastListService(pool)}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{
    const url=`http://127.0.0.1:${server.address().port}/api/v1/admin/podcasts/all`,get=()=>fetch(url,{headers:{Cookie:'metalearn-access=ok'}});
    let response=await get();assert.equal(response.status,200);const page=(await response.json()).data;assert.equal(page.items[0].title,'Published');assert.equal(page.items[0].isOwn,false);assert.equal(page.items[0].authorId,undefined);
    const before=queries;granted=false;response=await get();assert.equal(response.status,403);assert.equal(queries,before);
    granted=true;active=false;assert.equal((await get()).status,403);assert.equal(queries,before);
    active=true;dbFailure=true;response=await get();assert.equal(response.status,500);assert.equal((await response.json()).error.code,'INTERNAL_ERROR');
  }finally{await new Promise(r=>server.close(r))}
});

test('queue count is separately authorized, excludes the reviewer, and never counts other statuses',async()=>{
  let allowed=false,active=true,queryArgs=null;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(sql.includes('SELECT p.user_id FROM platform_owner'))return [[]];
    if(sql.includes('JOIN admin_permission_grants g')){assert.deepEqual(args,['podcasts:approve','actor','session']);return [allowed&&active?[{id:'actor'}]:[]]}
    if(sql.startsWith('SELECT COUNT(*) AS total FROM podcast_working_copies')){assert.match(sql,/w.status='pending'/);assert.match(sql,/p.author_id<>\?/);queryArgs=args;return [[{total:13}]]}
    throw Error(sql)
  }};const service=createPodcastListService({async getConnection(){return conn}});
  await assert.rejects(service.countQueue(actor));assert.equal(queryArgs,null);allowed=true;assert.equal(await service.countQueue(actor),13);assert.deepEqual(queryArgs,['actor','actor']);active=false;await assert.rejects(service.countQueue(actor));
});

test('review queue orders newly submitted edits before old submissions and uses the same keyset time',async()=>{
  const {listPodcastMetadata}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js');let sql,args;
  const rows=Array.from({length:8},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,title:i===0?'Edit of older podcast':`Submission ${i}`,authorId:'author',authorName:'Author',status:'pending',feedback:null,isEdit:i===0?1:0,sortCreated:`2026-12-${String(20-i).padStart(2,'0')} 12:00:00.000000`}));
  const conn={async query(q,a){sql=q;args=a;return [rows]}};
  const first=await listPodcastMetadata(conn,'queue','reviewer',null);assert.equal(first.items[0].title,'Edit of older podcast');assert.equal(first.items[0].isEdit,true);assert.match(sql,/ORDER BY r\.created_at DESC/);assert.match(sql,/w.submitted_by IS NULL OR w.submitted_by<>\?/);assert.deepEqual(args,['reviewer','reviewer',8]);
  await listPodcastMetadata(conn,'queue','reviewer',first.nextCursor);assert.match(sql,/r\.created_at < \?/);assert.deepEqual(args.slice(2,5),[rows[6].sortCreated,rows[6].sortCreated,rows[6].id]);
});

test('personal submissions include only owned work or own pending submissions, newest submission first',async()=>{
  const {listPodcastMetadata}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js');let sql,args;
  const rows=Array.from({length:8},(_,i)=>({id:`${String(i+1).padStart(8,'0')}-1111-4111-8111-111111111111`,title:`Item ${i}`,authorId:i===0?'other':'actor',authorName:'Author',status:'pending',isEdit:i===0?1:0,sortCreated:`2026-12-${String(20-i).padStart(2,'0')} 10:00:00.000000`}));
  const conn={async query(q,a){sql=q;args=a;return [rows]}};const page=await listPodcastMetadata(conn,'working','actor',null);
  assert.match(sql,/p.author_id=\? OR \(w.submitted_by=\? AND w.status='pending'\)/);assert.match(sql,/ORDER BY r\.created_at DESC, p.id DESC/);assert.match(sql,/EXISTS\(SELECT 1 FROM podcast_publications/);assert.deepEqual(args,['actor','actor',8]);assert.equal(page.items[0].isEdit,true);assert.equal(page.items[0].isOwn,false);
  await listPodcastMetadata(conn,'working','actor',page.nextCursor);assert.match(sql,/r\.created_at < \?/);assert.deepEqual(args.slice(2,5),[rows[6].sortCreated,rows[6].sortCreated,rows[6].id]);
});

test('active admins can list only their own working submissions after a grant is revoked',async()=>{
  let active=true,sql='',args=[];
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(q){
    if(q.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(q.includes('SELECT p.user_id FROM platform_owner')||q.includes('JOIN admin_permission_grants'))return [[]];
    if(q.includes('JOIN user_role_assignments'))return [active?[{id:'actor'}]:[]];
    throw Error(q);
  },async query(q,a){if(q.includes('COUNT(*)'))return [[{total:0}]];sql=q;args=a;return [[]]}};
  const service=createPodcastListService({async getConnection(){return conn}});
  await service.list(actor,'working',null);assert.match(sql,/p.author_id=\? OR \(w.submitted_by=\? AND w.status='pending'\)/);assert.deepEqual(args,['actor','actor',8]);
  active=false;await assert.rejects(service.list(actor,'working',null));
});
