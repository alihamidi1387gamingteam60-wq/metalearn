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
  grants.add('podcasts:update');let page=await service.list(actor,'mine',null);assert.match(sql,/JOIN podcast_publications/);assert.match(sql,/p.author_id=\?/);assert.deepEqual(args,['actor',null,null,8]);assert.equal(page.items[0].audioKey,undefined);assert.equal(page.totalPublished,42);
  await service.list(actor,'related',null);assert.match(sql,/JOIN podcast_publications/);assert.doesNotMatch(sql,/JOIN podcast_working_copies/);assert.deepEqual(args,[null,null,8]);await assert.rejects(service.list(actor,'all',null));
  await service.list(actor,'working',null);assert.match(sql,/w.feedback/);assert.match(sql,/p.author_id=\?/);await assert.rejects(service.list(actor,'queue',null));
  grants.clear();grants.add('podcasts:approve');await service.list(actor,'queue',null);assert.match(sql,/p.author_id<>\?/);assert.match(sql,/w.status='pending'/);assert.match(sql,/NULL AS feedback/);await assert.rejects(service.list(actor,'all',null));
  grants.clear();grants.add('podcasts:all:read');await service.list(actor,'all',null);assert.match(sql,/JOIN podcast_publications/);assert.doesNotMatch(sql,/JOIN podcast_working_copies/);assert.deepEqual(args,[null,null,8]);
  await service.list(actor,'all',null,'50%_x=');assert.match(sql,/r.title LIKE/);assert.match(sql,/r.description LIKE/);assert.deepEqual(args,['%50=%=_x==%','%50=%=_x==%',null,null,8]);
  active=false;await assert.rejects(service.list(actor,'all',null));active=true;owner=true;grants.clear();for(const view of ['mine','working','queue','all','related'])await service.list(actor,view,null);
});
test('podcast endpoints require a live principal, validate inputs and do not cache',async()=>{
  let valid=true;const calls=[];
  const authorization=createAuthorization(async token=>valid&&token==='ok'?{user:{id:'actor'},sessionId:'session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
  const podcastList={async list(...args){calls.push(args);return {items:[],nextCursor:null}}};
  const server=createApp([],{authorization,podcastList}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const get=path=>fetch(`http://127.0.0.1:${server.address().port}/api/v1/admin/podcasts/${path}`,{headers:{Cookie:'metalearn-access=ok'}});
    let response=await get('queue');assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls[0],[actor,'queue',null,'']);
    assert.equal((await get('other')).status,400);assert.equal((await get('queue?after=bad')).status,400);assert.equal((await get('queue?extra=1')).status,400);assert.equal(calls.length,1);assert.equal((await get('all?q='+encodeURIComponent('x'.repeat(101)))).status,400);await get('all?q=hello');assert.deepEqual(calls[1],[actor,'all',null,'hello']);
    valid=false;assert.equal((await get('queue')).status,401);
  } finally {await new Promise(resolve=>server.close(resolve));}
});

test('podcast views use a seven-item page with an eighth item only as next cursor sentinel',async()=>{
  const {listPodcastMetadata}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js');
  let limit;const rows=Array.from({length:8},(_,i)=>({id:`id-${i}`,title:`Title ${i}`,authorName:'Author',status:'published',feedback:null}));const conn={async query(sql,args){limit=args.at(-1);assert.match(sql,/ORDER BY p.id LIMIT/);return [rows]}};
  for(const view of ['all','mine','queue','working']){const result=await listPodcastMetadata(conn,view,'actor',null);assert.equal(limit,8);assert.equal(result.items.length,7);assert.equal(result.nextCursor,'id-6')}
});
