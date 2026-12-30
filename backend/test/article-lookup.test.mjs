import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArticleLookupService,isArticleSlug,ArticleLookupForbidden} from '../dist/modules/cms/content/articles/services/article-lookup-service.js';
import {createApp} from '../dist/app.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
const actor={userId:'11111111-1111-4111-8111-111111111111',sessionId:'22222222-2222-4222-8222-222222222222'};
function fakePool({allowed=true,exists=false,rows=[]}={}){
 const calls=[];let committed=0,rolled=0,released=0;
 const conn={async beginTransaction(){},async commit(){committed++},async rollback(){rolled++},release(){released++},async execute(sql,params=[]){calls.push({sql,params});if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:actor.userId}]];if(sql.includes('FROM users u JOIN auth_sessions'))return [allowed?[{id:actor.userId}]:[]];if(sql.includes('WHERE slug_key='))return [exists?[{id:'taken'}]:[]];if(sql.includes('FROM articles a JOIN article_revisions'))return [rows];throw Error(sql)}};
 return {pool:{async getConnection(){return conn}},calls,get counts(){return{committed,rolled,released}}};
}
test('slug syntax and lookup use exact binary key and fail closed',async()=>{
 for(const slug of ['hello','one-2', 'a'.repeat(100)])assert.ok(isArticleSlug(slug));
 for(const slug of ['', 'hello--you','-a','a-','UPPER','trailing\n','سلام','a'.repeat(101),null])assert.equal(isArticleSlug(slug),false);
 const db=fakePool({exists:true}),service=createArticleLookupService(db.pool);assert.deepEqual(await service.slugAvailable(actor,'some-slug'),{available:false});assert.deepEqual(db.calls.at(-1).params,[Buffer.from('some-slug')]);assert.deepEqual(db.counts,{committed:1,rolled:0,released:1});
 const denied=fakePool({allowed:false});await assert.rejects(createArticleLookupService(denied.pool).slugAvailable(actor,'some-slug'),ArticleLookupForbidden);assert.equal(denied.calls.length,2);assert.deepEqual(denied.counts,{committed:0,rolled:1,released:1});
});
test('related lookup uses published revisions, escapes LIKE and paginates',async()=>{
 const rows=Array.from({length:8},(_,i)=>({id:`id-${i}`,title:'Title',authorName:'Author'}));const db=fakePool({rows});
 const page=await createArticleLookupService(db.pool).related(actor,'!_%',null);assert.equal(page.items.length,7);assert.equal(page.nextCursor,'id-6');assert.match(db.calls.at(-1).sql,/a\.published_revision_id/);assert.match(db.calls.at(-1).sql,/ESCAPE '!'/);assert.equal(db.calls.at(-1).params[1],'!!!_!%');assert.match(db.calls.at(-1).sql,/LIMIT 8/);
 const short=fakePool({rows:rows.slice(0,7)}),single=await createArticleLookupService(short.pool).related(actor,'',null,actor.userId);assert.equal(single.items.length,7);assert.equal(single.nextCursor,null);assert.match(short.calls.at(-1).sql,/a\.id<>\?/);assert.deepEqual(short.calls.at(-1).params.slice(3,5),[actor.userId,actor.userId]);
 const next=fakePool({rows:rows.slice(7)}),last=await createArticleLookupService(next.pool).related(actor,'','id-6');assert.equal(last.items.length,1);assert.equal(last.nextCursor,null);assert.deepEqual(next.calls.at(-1).params.slice(-2),['id-6','id-6']);
});
test('article read routes require session, validate inputs and call authorization service',async()=>{
 const auth=createAuthorization(async token=>token==='yes'?{user:{id:actor.userId},sessionId:actor.sessionId,roles:['admin'],expiresAt:new Date(Date.now()+10000)}:null,false);let calls=[];
 const service={async detail(a,id,view){calls.push([a,id,view]);return {id}},async slugAvailable(a,s){calls.push([a,s]);return {available:true}},async related(a,q,c,e){calls.push([a,q,c,e]);return {items:[],nextCursor:null}},async list(a,v,q,c){calls.push([a,v,q,c]);return {items:[],nextCursor:null,totalPublished:0}},async queue(a,c){calls.push([a,c]);return {items:[],nextCursor:null,totalQueue:0}},async countQueue(a){calls.push(['count',a]);return {count:3}},async ownQueue(a,c){calls.push([a,c]);return {items:[],nextCursor:null}}};
 const server=createApp(['http://localhost:3000'],{authorization:auth,articleLookup:service}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const root=`http://127.0.0.1:${server.address().port}/api/v1/admin/articles`;const headers={Cookie:'metalearn-access=yes'};
  assert.equal((await fetch(`${root}/slug-availability?slug=example`)).status,401);assert.equal((await fetch(`${root}/queue/count`)).status,401);assert.equal((await fetch(`${root}/queue/count?extra=1`,{headers})).status,400);
  assert.equal((await fetch(`${root}/slug-availability?slug=UPPER`,{headers})).status,400);
  assert.equal((await fetch(`${root}/related?after=bad`,{headers})).status,400);assert.equal((await fetch(`${root}/related?exclude=bad`,{headers})).status,400);assert.equal((await fetch(`${root}/list/queue`,{headers})).status,400);assert.equal((await fetch(`${root}/list/mine?after=bad`,{headers})).status,400);assert.equal((await fetch(`${root}/queue?after=bad`,{headers})).status,400);assert.equal((await fetch(`${root}/my-queue?after=bad`,{headers})).status,400);assert.equal(calls.length,0);
  const slug=await fetch(`${root}/slug-availability?slug=example`,{headers});assert.equal(slug.status,200);assert.match(slug.headers.get('cache-control'),/no-store/);assert.deepEqual(await slug.json(),{data:{available:true}});
  assert.equal((await fetch(`${root}/related?q=hello`,{headers})).status,200);assert.deepEqual(calls[1],[actor,'hello',null,null]);assert.equal((await fetch(`${root}/related?exclude=${actor.userId}`,{headers})).status,200);assert.deepEqual(calls.pop(),[actor,'',null,actor.userId]);assert.equal((await fetch(`${root}/list/mine`,{headers})).status,200);assert.deepEqual(calls[2],[actor,'mine','',null]);assert.equal((await fetch(`${root}/queue`,{headers})).status,200);assert.deepEqual(calls[3],[actor,null]);assert.equal((await fetch(`${root}/my-queue`,{headers})).status,200);assert.deepEqual(calls[4],[actor,null]);assert.equal((await fetch(`${root}/detail/published/${actor.userId}`,{headers})).status,200);assert.deepEqual(calls[5],[actor,actor.userId,'published']);assert.equal((await fetch(`${root}/detail/own-pending/${actor.userId}`,{headers})).status,200);assert.deepEqual(calls[6],[actor,actor.userId,'own-pending']);assert.equal((await fetch(`${root}/detail/published/bad`,{headers})).status,400);assert.equal((await fetch(`${root}/detail/other/${actor.userId}`,{headers})).status,400);const count=await fetch(`${root}/queue/count`,{headers});assert.equal(count.status,200);assert.match(count.headers.get('cache-control'),/no-store/);assert.deepEqual(await count.json(),{data:{count:3}});assert.deepEqual(calls.at(-1),['count',actor]);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});

test('published list enforces list scopes, excludes draft fields and uses escaped keyset query',async()=>{
 const calls=[];let role='admin',grants=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){
  calls.push({sql,params});if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:'owner'}]];
  const scope=params[2];assert.match(sql,/access_grant\.permission IN/);const hasAccess=grants.some(p=>['articles:update','articles:approve','articles:edit-others','articles:delete'].includes(p));const allowed=role==='owner'||(role==='admin'&&hasAccess&&((['mine','edit'].includes(scope))||(['create','all'].includes(scope)&&grants.includes('articles:update'))||(scope==='all'&&(grants.includes('articles:edit-others')||grants.includes('articles:delete')))||(scope==='queue'&&grants.includes('articles:approve'))));
  return [allowed?[{id:actor.userId}]:[]];
 },async query(sql,params=[]){calls.push({sql,params});if(sql.includes('COUNT(*)'))return [[{total:9}]];
  return [Array.from({length:8},(_,i)=>({id:`00000000-0000-4000-8000-00000000000${i}`,authorId:actor.userId,authorName:'Writer',title:'Published',revisionId:'published-revision',workingRevisionId:'working-revision',sortPublished:'2026-12-20 09:20:00.000000',contentJson:'SECRET'}))];
 }};
 const service=createArticleLookupService({async getConnection(){return conn}});
 await assert.rejects(service.list(actor,'all','',null),ArticleLookupForbidden);
 await assert.rejects(service.list(actor,'mine','',null),ArticleLookupForbidden);grants=['articles:update'];let page=await service.list(actor,'mine','',null);assert.equal(page.items.length,7);assert.equal(page.totalPublished,9);assert.equal(page.items[0].isOwn,true);assert.equal('contentJson' in page.items[0],false);assert.equal(page.items[0].revisionId,'published-revision');assert.equal(page.items[0].workingRevisionId,'working-revision');
 const mineQuery=calls.find(call=>call.sql.includes('DATE_FORMAT(a.published_at'));assert.match(mineQuery.sql,/a\.author_id=\?/);assert.match(mineQuery.sql,/a\.published_revision_id IS NOT NULL/);assert.equal(mineQuery.params[0],actor.userId);
 role='user';await assert.rejects(service.list(actor,'mine','',null),ArticleLookupForbidden);
 role='admin';grants=['articles:delete'];assert.equal((await service.list(actor,'all','',null)).items.length,7);assert.equal((await service.list(actor,'mine','',null)).items.length,7);
 grants=['articles:edit-others'];page=await service.list(actor,'all','%_!',page.nextCursor);assert.ok(page.nextCursor);const query=calls.filter(call=>call.sql.includes('DATE_FORMAT(a.published_at')).at(-1);assert.doesNotMatch(query.sql,/a\.author_id=\?/);assert.equal(query.params[0],'%!%!_!!%');assert.match(query.sql,/published_at < \?/);
 assert.throws(()=>service.list(actor,'all','','bad'),TypeError);
});


test('published edit state links to a pending revision only when the actor may view it',async()=>{
 let owner=false,reviewGrant=false;const rows=[
  {id:'mine',authorId:actor.userId,workingSubmitter:actor.userId,workingStatus:'pending',workingRevisionId:'work'},
  {id:'other',authorId:'other',workingSubmitter:'other',workingStatus:'pending',workingRevisionId:'work'},
  {id:'own-edited-by-other',authorId:actor.userId,workingSubmitter:'other',workingStatus:'pending',workingRevisionId:'work'},
  {id:'draft',authorId:'other',workingSubmitter:'other',workingStatus:'draft',workingRevisionId:'work'},
  {id:'own-draft',authorId:actor.userId,workingSubmitter:actor.userId,workingStatus:'draft',workingRevisionId:'work'},
  {id:'clear',authorId:actor.userId,workingSubmitter:null,workingStatus:null,workingRevisionId:null}].map(item=>({...item,title:item.id,authorName:'Author',revisionId:'pub',sortPublished:'2026-12-20 09:20:00.000000'}));
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:owner?actor.userId:'other'}]];if(sql.includes('FROM users u JOIN auth_sessions')){assert.match(sql,/review_grant.permission='articles:approve'/);return [[{id:actor.userId,canReview:Number(reviewGrant)}]]}throw Error(sql)},async query(sql){return [sql.includes('COUNT(*)')?[{total:rows.length}]:rows]}};
 const service=createArticleLookupService({async getConnection(){return conn}});
 let items=(await service.list(actor,'all','',null)).items;assert.deepEqual(items.map(x=>x.pendingSource),['my-queue',null,null,null,null,null]);assert.deepEqual(items.map(x=>x.editLocked),[true,true,true,true,false,false]);
 reviewGrant=true;items=(await service.list(actor,'all','',null)).items;assert.deepEqual(items.map(x=>x.pendingSource),['my-queue','queue',null,null,null,null]);
 owner=true;items=(await service.list(actor,'all','',null)).items;assert.deepEqual(items.map(x=>x.pendingSource),['queue','queue','queue',null,null,null]);
});

test('review queue requires approve grant and excludes own author and submitter',async()=>{
 const calls=[];let grant=false;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){calls.push({sql,params});if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:'owner'}]];return [grant?[{id:actor.userId}]:[]]},async query(sql,params=[]){calls.push({sql,params});if(sql.includes('COUNT(*)'))return [[{total:1}]];return [[{id:'a',title:'Pending',authorId:'other',authorName:'Author',isEdit:1,sortCreated:'2026-12-20 09:20:00.000000',contentJson:'PRIVATE'}]]}};
 const service=createArticleLookupService({async getConnection(){return conn}});
 await assert.rejects(service.queue(actor,null),ArticleLookupForbidden);await assert.rejects(service.countQueue(actor),ArticleLookupForbidden);grant=true;
 const page=await service.queue(actor,null);assert.equal(page.totalQueue,1);assert.equal(page.items[0].isEdit,true);assert.equal('contentJson' in page.items[0],false);
 const authorization=calls.find(item=>item.sql.includes('FROM users u JOIN auth_sessions'));assert.match(authorization.sql, /articles:approve/);assert.deepEqual(authorization.params.slice(2),['queue','queue','queue','queue']);
 const query=calls.find(item=>item.sql.includes('DATE_FORMAT(r.created_at'));assert.match(query.sql,/working_status='pending'/);assert.match(query.sql,/a.author_id<>\?/);assert.match(query.sql,/a.submitted_by<>\?/);assert.deepEqual(query.params.slice(0,2),[actor.userId,actor.userId]);
 const count=await service.countQueue(actor);assert.deepEqual(count,{count:1});const queries=calls.filter(item=>item.sql.includes('COUNT(*)'));assert.equal(queries.length,2);assert.equal(queries[0].sql,queries[1].sql);assert.deepEqual(queries[1].params,[actor.userId,actor.userId]);grant=false;await assert.rejects(service.countQueue(actor),ArticleLookupForbidden);assert.throws(()=>service.queue(actor,'bad'),TypeError);
});


test('owner queue and badge include all pending submissions but ordinary reviewers only see reviewable ones',async()=>{
 let owner=true,allowed=true;const calls=[];
 const rows=[{id:'own-author',authorId:actor.userId,submitterId:'other',title:'Own article',authorName:'Me',sortCreated:'2026-12-20 09:20:00.000000'},{id:'own-submission',authorId:'other',submitterId:actor.userId,title:'Own submission',authorName:'Other',sortCreated:'2026-12-20 09:19:00.000000'},{id:'foreign',authorId:'other',submitterId:'other',title:'Other',authorName:'Other',sortCreated:'2026-12-20 09:18:00.000000'}];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:owner?actor.userId:'other-owner'}]];return [allowed?[{id:actor.userId}]:[]]},async query(sql,params){calls.push({sql,params});const filtered=sql.includes('a.author_id<>?')?rows.filter(row=>row.authorId!==actor.userId&&row.submitterId!==actor.userId):rows;return [sql.includes('COUNT(*)')?[{total:filtered.length}]:filtered]}};
 const service=createArticleLookupService({async getConnection(){return conn}});
 let page=await service.queue(actor,null);assert.deepEqual(page.items.map(item=>item.isOwn),[true,true,false]);assert.equal(page.totalQueue,3);assert.deepEqual(await service.countQueue(actor),{count:3});assert.doesNotMatch(calls[0].sql,/a.author_id<>\?/);assert.deepEqual(calls[0].params,[8]);assert.equal(calls[1].sql,calls[2].sql);
 calls.length=0;owner=false;page=await service.queue(actor,null);assert.deepEqual(page.items.map(item=>item.id),['foreign']);assert.equal(page.totalQueue,1);assert.deepEqual(await service.countQueue(actor),{count:1});assert.match(calls[0].sql,/a.author_id<>\?/);assert.deepEqual(calls[0].params,[actor.userId,actor.userId,8]);assert.equal(calls[1].sql,calls[2].sql);
 allowed=false;await assert.rejects(service.queue(actor,null),ArticleLookupForbidden);await assert.rejects(service.countQueue(actor),ArticleLookupForbidden);
});

test('own pending list scopes to the submitter, falling back to author only for legacy submissions',async()=>{
 const calls=[];let allowed=true;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){calls.push({sql,params});if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:'owner'}]];return [allowed?[{id:actor.userId}]:[]]},async query(sql,params=[]){calls.push({sql,params});return [[{id:'a',title:'Pending',authorId:actor.userId,authorName:'Writer',isEdit:0,sortCreated:'2026-12-20 09:20:00.000000',contentJson:'PRIVATE'}]]}};
 const service=createArticleLookupService({async getConnection(){return conn}}),page=await service.ownQueue(actor,null);
 assert.equal(page.items.length,1);assert.equal(page.items[0].isOwn,true);assert.equal('contentJson' in page.items[0],false);
 const sql=calls.find(item=>item.sql.includes('DATE_FORMAT(r.created_at'));assert.match(sql.sql,/working_status='pending'/);assert.match(sql.sql,/a.submitted_by=\? OR \(a.submitted_by IS NULL AND a.author_id=\?\)/);assert.deepEqual(sql.params.slice(0,2),[actor.userId,actor.userId]);
 assert.deepEqual(calls.find(item=>item.sql.includes('FROM users u JOIN auth_sessions')).params.slice(2),['mine','mine','mine','mine']);
 allowed=false;await assert.rejects(service.ownQueue(actor,null),ArticleLookupForbidden);assert.throws(()=>service.ownQueue(actor,'bad'),TypeError);
});

test('shared detail reads published or own pending revision under current permissions without exposing foreign drafts',async()=>{
 let allowed=true,hasRow=true,contentJson='{"type":"doc"}';const calls=[];const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){calls.push({sql,params});
  if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [allowed?[{id:actor.userId}]:[]];
  if(sql.includes('FROM articles a JOIN article_revisions'))return [hasRow?[{id:'article',revisionId:'revision',title:'Title',description:'Text',slug:'article',authorName:'Writer',contentJson,tagsJson:'["#tag"]',coverId:'cover'}]:[]];
  if(sql.includes('FROM article_related ar'))return [[{id:'related',title:'Related',authorName:'Writer',coverId:'related-cover'}]];throw Error(sql)
 }};const service=createArticleLookupService({async getConnection(){return conn}});
 const published=await service.detail(actor,'article','published');assert.equal(published.content.type,'doc');assert.deepEqual(published.tags,['#tag']);assert.equal(published.related[0].title,'Related');assert.equal(published.related[0].coverId,'related-cover');const relatedQuery=calls.find(x=>x.sql.includes('FROM article_related ar'));assert.match(relatedQuery.sql,/r.cover_media_id AS coverId/);assert.match(relatedQuery.sql,/a.published_revision_id IS NOT NULL AND a.published_at IS NOT NULL/);
 let access=calls.find(x=>x.sql.includes('FROM users u JOIN auth_sessions'));assert.deepEqual(access.params.slice(2),['edit','edit','edit','edit']);let query=calls.find(x=>x.sql.includes('FROM articles a JOIN article_revisions'));assert.match(query.sql,/r.id=a.published_revision_id/);assert.match(query.sql,/a.published_at IS NOT NULL/);assert.match(query.sql,/g.permission IN \('articles:update','articles:approve','articles:edit-others','articles:delete'\)/);assert.deepEqual(query.params,['article',actor.userId,actor.userId,actor.userId]);
 contentJson=JSON.stringify({format:'article-edit',version:1,slug:'new-slug',content:{type:'doc'}});const oldPublic=await service.detail(actor,'article','published');assert.equal(oldPublic.slug,'article');assert.equal(oldPublic.content.type,'doc');
 calls.length=0;const pending=await service.detail(actor,'article','own-pending');assert.equal(pending.slug,'new-slug');assert.equal(pending.content.type,'doc');access=calls.find(x=>x.sql.includes('FROM users u JOIN auth_sessions'));assert.deepEqual(access.params.slice(2),['mine','mine','mine','mine']);query=calls.find(x=>x.sql.includes('FROM articles a JOIN article_revisions'));assert.match(query.sql,/r.id=a.working_revision_id/);assert.match(query.sql,/a.working_status='pending'/);assert.match(query.sql,/a.submitted_by=\? OR \(a.submitted_by IS NULL AND a.author_id=\?\)/);assert.deepEqual(query.params,['article',actor.userId,actor.userId]);
 hasRow=false;assert.equal(await service.detail(actor,'foreign','own-pending'),null);allowed=false;await assert.rejects(service.detail(actor,'article','own-pending'),ArticleLookupForbidden);
});

test('article statistics require a live authorized session and count publications only',async()=>{
 let allowed=false;const calls=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){calls.push({sql,params});if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:'owner'}]];return [allowed?[{id:actor.userId}]:[]]},async query(sql){calls.push({sql});return [[{total:7}]]}};
 const service=createArticleLookupService({async getConnection(){return conn}});
 await assert.rejects(service.stats(actor),ArticleLookupForbidden);allowed=true;
 assert.deepEqual(await service.stats(actor),{total:7});
 const auth=calls.filter(x=>x.sql.includes('FROM users u JOIN auth_sessions')).at(-1);assert.deepEqual(auth.params.slice(2),['stats','stats','stats','stats']);assert.match(auth.sql,/articles:approve/);assert.match(auth.sql,/articles:update/);assert.match(auth.sql,/articles:delete/);
 const count=calls.at(-1).sql;assert.match(count,/published_revision_id IS NOT NULL/);assert.match(count,/published_at IS NOT NULL/);
});

test('edit loader requires an active update grant, checks authorship and never selects pending revisions',async()=>{
 let allowed=true,found=true;const calls=[];const id='33333333-3333-4333-8333-333333333333',rev='44444444-4444-4444-8444-444444444444';
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,params=[]){calls.push({sql,params});
  if(sql.includes('FROM platform_owner WHERE singleton=1'))return [[{user_id:actor.userId}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [allowed?[{id:actor.userId}]:[]];
  if(sql.includes('FROM articles a JOIN article_revisions'))return [found?[{id,publishedRevisionId:rev,workingRevisionId:null,revisionId:rev,status:null,slug:'article',title:'Title',description:'Text',contentJson:'{"type":"doc"}',tagsJson:'["#tag"]',coverId:null}]:[]];
  if(sql.includes('FROM article_related ar'))return [[]];throw Error(sql);
 }};const service=createArticleLookupService({async getConnection(){return conn}});
 const item=await service.edit(actor,id);assert.equal(item.publishedRevisionId,rev);assert.equal(item.workingRevisionId,null);const query=calls.find(c=>c.sql.includes('COALESCE(a.working_revision_id'));assert.match(query.sql,/a\.author_id=\?/);assert.match(query.sql,/working_status IN \('draft','changes_requested'\)/);assert.deepEqual(query.params,[id,actor.userId,actor.userId,actor.userId,actor.userId,actor.userId]);
 found=false;assert.equal(await service.edit(actor,id),null);allowed=false;await assert.rejects(service.edit(actor,id),ArticleLookupForbidden);
});
