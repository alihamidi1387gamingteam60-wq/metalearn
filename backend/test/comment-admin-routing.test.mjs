import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../dist/app.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';

const user='11111111-1111-4111-8111-111111111111', session='22222222-2222-4222-8222-222222222222', podcast='33333333-3333-4333-8333-333333333333', comment='44444444-4444-4444-8444-444444444444';
test('user management router does not intercept comment routes; reviewer and owner checks remain independent',async()=>{
 let role='admin', grants=['comments:podcasts:moderate'], signedIn=true, status='pending', podcastAuthor=user, replies=[];
 const principal=()=>({user:{id:user},sessionId:session,roles:[role],expiresAt:new Date(Date.now()+60000)});
 const auth=createAuthorization(async token=>signedIn&&token==='valid'?principal():null,false,async(_id,permission)=>grants.includes(permission));
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('INSERT INTO auth_rate_limits'))return [{affectedRows:1}];
  if(sql.startsWith('SELECT attempts'))return [[{attempts:1,expires_at:new Date(Date.now()+3600000)}]];
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:user}]];
  if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id')){assert.match(sql,/g.permission='comments:podcasts:moderate'/);return [role==='owner'||(role==='admin'&&grants.includes('comments:podcasts:moderate'))?[{}]:[]]}
  if(sql.startsWith('SELECT 1 FROM user_role_assignments'))return [role==='admin'&&grants.includes('podcasts:update')?[{}]:[]];
  if(sql.includes('SELECT COUNT(*) AS total FROM comments'))return [[{total:status==='pending'?1:0}]];
  if(sql.includes('FROM comments c JOIN users u')&&sql.includes('LEFT JOIN comments parent'))return [[{id:comment,podcastId:podcast,parentId:null,body:'text',status,createdAt:'2026-01-01',authorName:'Author'}]];
  if(sql.includes('FROM comments c JOIN users u'))return [[{id:comment,podcastId:podcast,body:'text',authorName:'Author'}]];
  if(sql.startsWith('SELECT id,author_id AS authorId FROM podcasts'))return [[{id:podcast,authorId:podcastAuthor}]];
  if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId,status'))return [[{id:comment,parentId:null,authorId:'another',status}]];
  if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [[{podcast_id:podcast}]];
  if(sql.startsWith('INSERT INTO comments')){replies.push(args);return [{affectedRows:1}]}
  if(sql.startsWith('UPDATE comments')){if(sql.includes("status='approved'"))status='approved';return [{affectedRows:1}]}
  if(sql.includes('parent_id IN'))return [[]];
  if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId'))return [[{id:comment,parentId:null,authorId:'another'}]];
  if(sql.startsWith('DELETE FROM comments'))return [{affectedRows:1}];
  throw Error(sql);
 }};
 const users={count:async()=>42};
 const server=createApp(['https://example.test'],{authorization:auth,administrationUsers:users,podcastPublicMediaPool:{async getConnection(){return conn}},commentRateKey:Buffer.alloc(32,1)}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`;
 try{
  let res=await fetch(`${base}/csrf`);const csrf=(await res.json()).data.csrfToken, cookie=res.headers.get('set-cookie').split(';')[0]+'; metalearn-access=valid';
  const headers={cookie,origin:'https://example.test','content-type':'application/json','x-csrf-token':csrf};
  const get=path=>fetch(base+path,{headers});const action=(action,body)=>fetch(`${base}/comments/${podcast}/${comment}`,{method:'PUT',headers,body:JSON.stringify({action,...body})});
  for(const path of ['/comments?status=approved','/comments?status=pending','/comments/count',`/comments/${comment}`])assert.equal((await get(path)).status,200,path);
  assert.equal((await get('/users/count')).status,403);
  assert.equal((await action('approve')).status,204);assert.equal((await action('edit',{body:'edited'})).status,204);assert.equal((await action('delete')).status,204);status='pending';assert.equal((await action('reject')).status,204);status='pending';assert.equal((await action('reply',{body:'hello'})).status,204);assert.deepEqual(replies[0].slice(1),[podcast,comment,user,'hello']);
  for(const denied of [['comments:podcasts:review'],['podcasts:approve'],['podcasts:delete'],['podcasts:edit-others'],[]]){grants=denied;for(const path of ['/comments','/comments/count',`/comments/${comment}`])assert.equal((await get(path)).status,403);assert.equal((await action('approve')).status,403)}
  grants=['podcasts:update'];status='pending';assert.equal((await get('/comments')).status,200);assert.equal((await get('/comments/count')).status,200);assert.equal((await action('approve')).status,204);status='pending';podcastAuthor='someone else';assert.equal((await action('approve')).status,403);podcastAuthor=user;
  grants=['comments:podcasts:moderate'];role='user';assert.equal((await get('/comments')).status,403);
  role='owner';grants=[];assert.equal((await get('/comments')).status,200);res=await get('/users/count');assert.equal(res.status,200);assert.equal((await res.json()).data.total,42);
  signedIn=false;assert.equal((await get('/comments')).status,401);assert.equal((await get('/users/count')).status,401);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
