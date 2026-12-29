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
 for(const slug of ['hello','one-2', 'a'.repeat(200)])assert.ok(isArticleSlug(slug));
 for(const slug of ['', 'hello--you','-a','a-','UPPER','trailing\n','سلام','a'.repeat(201),null])assert.equal(isArticleSlug(slug),false);
 const db=fakePool({exists:true}),service=createArticleLookupService(db.pool);assert.deepEqual(await service.slugAvailable(actor,'some-slug'),{available:false});assert.deepEqual(db.calls.at(-1).params,[Buffer.from('some-slug')]);assert.deepEqual(db.counts,{committed:1,rolled:0,released:1});
 const denied=fakePool({allowed:false});await assert.rejects(createArticleLookupService(denied.pool).slugAvailable(actor,'some-slug'),ArticleLookupForbidden);assert.equal(denied.calls.length,2);assert.deepEqual(denied.counts,{committed:0,rolled:1,released:1});
});
test('related lookup uses published revisions, escapes LIKE and paginates',async()=>{
 const rows=Array.from({length:21},(_,i)=>({id:`id-${i}`,title:'Title',authorName:'Author'}));const db=fakePool({rows});
 const page=await createArticleLookupService(db.pool).related(actor,'!_%',null);assert.equal(page.items.length,20);assert.equal(page.nextCursor,'id-19');assert.match(db.calls.at(-1).sql,/a\.published_revision_id/);assert.match(db.calls.at(-1).sql,/ESCAPE '!'/);assert.equal(db.calls.at(-1).params[1],'!!!_!%');
});
test('article read routes require session, validate inputs and call authorization service',async()=>{
 const auth=createAuthorization(async token=>token==='yes'?{user:{id:actor.userId},sessionId:actor.sessionId,roles:['admin'],expiresAt:new Date(Date.now()+10000)}:null,false);let calls=[];
 const service={async slugAvailable(a,s){calls.push([a,s]);return {available:true}},async related(a,q,c){calls.push([a,q,c]);return {items:[],nextCursor:null}}};
 const server=createApp(['http://localhost:3000'],{authorization:auth,articleLookup:service}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const root=`http://127.0.0.1:${server.address().port}/api/v1/admin/articles`;const headers={Cookie:'metalearn-access=yes'};
  assert.equal((await fetch(`${root}/slug-availability?slug=example`)).status,401);
  assert.equal((await fetch(`${root}/slug-availability?slug=UPPER`,{headers})).status,400);
  assert.equal((await fetch(`${root}/related?after=bad`,{headers})).status,400);assert.equal(calls.length,0);
  const slug=await fetch(`${root}/slug-availability?slug=example`,{headers});assert.equal(slug.status,200);assert.match(slug.headers.get('cache-control'),/no-store/);assert.deepEqual(await slug.json(),{data:{available:true}});
  assert.equal((await fetch(`${root}/related?q=hello`,{headers})).status,200);assert.deepEqual(calls[1],[actor,'hello',null]);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});
