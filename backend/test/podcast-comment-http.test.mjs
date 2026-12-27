import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../dist/app.js';
const user='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222',podcast='33333333-3333-4333-8333-333333333333';
test('comment HTTP flow enforces CSRF, session, independent review grant and server-established author',async()=>{
 let signedIn=true,review=false,author='other',inserts=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('INSERT INTO auth_rate_limits'))return [{affectedRows:1}];if(sql.startsWith('SELECT attempts'))return [[{attempts:1,expires_at:new Date(Date.now()+3600000)}]];
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:user}]];
  if(sql.startsWith('SELECT 1 FROM user_role_assignments'))return [[]];if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id')){assert.match(sql,/g.permission='comments:podcasts:moderate'/);return [review?[{}]:[]]};
  if(sql.includes('SELECT p.author_id AS authorId FROM podcasts'))return [[{authorId:author}]];
  if(sql.startsWith('INSERT INTO comments')){inserts.push(args);return [{affectedRows:1}]}
  if(sql.includes("WHERE c.status='pending' AND c.podcast_id IS NOT NULL")){assert.match(sql,/JOIN users u ON u.id=c.author_id JOIN podcast_publications/);return [[{total:3}]];}
  if(sql.includes('SELECT COUNT(*) AS total FROM comments')){assert.match(sql,/JOIN podcast_publications pub ON pub.podcast_id=c.podcast_id WHERE c.status='approved'/);return [[{total:4}]];}
  if(sql.includes('FROM comments c JOIN users u')&&sql.includes('JOIN podcast_publications pub')){assert.doesNotMatch(sql,/podcast_revisions|podcastTitle|parent_id AS parentId|created_at AS createdAt/);return [[]];}
  if(sql.includes('FROM comments c JOIN users u'))return [[]];throw Error(sql)
 }};
 const pool={async getConnection(){return conn}},auth={requireAuthenticated(){return (_req,res,next)=>{if(!signedIn)return res.sendStatus(401);res.locals.principal={user:{id:user},sessionId:session,roles:['user']};next()}}};
 const app=createApp(['https://example.test'],{podcastPublicMediaPool:pool,authorization:auth,commentRateKey:Buffer.alloc(32,1)}),server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{let res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers:{'content-type':'application/json','origin':'https://example.test'},body:JSON.stringify({body:'Hi'})});assert.equal(res.status,403);assert.equal(inserts.length,0);
 res=await fetch(`${base}/api/v1/comments/csrf`);const token=(await res.json()).data.csrfToken,cookie=res.headers.get('set-cookie').split(';')[0],headers={'content-type':'application/json','origin':'https://example.test','x-csrf-token':token,'cookie':cookie};
 signedIn=false;res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers,body:JSON.stringify({body:'Hi'})});assert.equal(res.status,401);signedIn=true;
 res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers,body:JSON.stringify({body:'Hi',status:'approved'})});assert.equal(res.status,400);assert.equal(inserts.length,0);
 res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers,body:JSON.stringify({body:'Hi'})});assert.equal(res.status,201);assert.equal((await res.json()).data.status,'pending');assert.equal(inserts[0][3],user);
 author=user;res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers,body:JSON.stringify({body:'Recorder'})});assert.equal(res.status,201);assert.equal((await res.json()).data.status,'approved');
 signedIn=false;res=await fetch(`${base}/api/v1/admin/comments/count`);assert.equal(res.status,401);signedIn=true;res=await fetch(`${base}/api/v1/admin/comments/count`);assert.equal(res.status,403);res=await fetch(`${base}/api/v1/admin/comments`);assert.equal(res.status,403);review=true;res=await fetch(`${base}/api/v1/admin/comments/count`);assert.equal(res.status,200);assert.deepEqual((await res.json()).data,{count:3});res=await fetch(`${base}/api/v1/admin/comments`);assert.equal(res.status,200);const queue=(await res.json()).data;assert.deepEqual(queue.items,[]);assert.equal(queue.totalPublished,4);
 res=await fetch(`${base}/api/v1/comments/${podcast}`);assert.equal(res.status,200);assert.deepEqual((await res.json()).data.items,[]);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});

test('comment-only admin CSRF and authorized deletion remove the selected subtree, not other comments',async()=>{
 const root='44444444-4444-4444-8444-444444444444',child='55555555-5555-4555-8555-555555555555',other='66666666-6666-4666-8666-666666666666';
 let review=false,signedIn=true;const rows=[{id:root,parentId:null,authorId:user},{id:child,parentId:root,authorId:'other'},{id:other,parentId:null,authorId:'other'}];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:user}]];
  if(sql.startsWith('SELECT 1 FROM user_role_assignments'))return [[]];if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id')){assert.match(sql,/g.permission='comments:podcasts:moderate'/);return [review?[{}]:[]]};
  if(sql.startsWith('SELECT id,author_id AS authorId FROM podcasts'))return [[{id:podcast}]];
  if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId'))return [rows.filter(row=>sql.includes('parent_id IN')?args.slice(1).includes(row.parentId):row.id===args[1]).map(row=>({...row,status:'approved'}))];
  if(sql.startsWith('DELETE FROM comments')){const ids=args.slice(1);for(let i=rows.length-1;i>=0;i--)if(ids.includes(rows[i].id))rows.splice(i,1);return [{affectedRows:ids.length}]}
  throw Error(sql);
 }};
 const pool={async getConnection(){return conn}},auth={requireAuthenticated(){return (_req,res,next)=>{if(!signedIn)return res.sendStatus(401);res.locals.principal={user:{id:user},sessionId:session};next()}}};
 const app=createApp(['https://example.test'],{podcastPublicMediaPool:pool,authorization:auth,commentRateKey:Buffer.alloc(32,1)}),server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const url=`${base}/api/v1/admin/comments/${podcast}/${root}`,body=JSON.stringify({action:'delete'});
  let response=await fetch(url,{method:'PUT',headers:{'content-type':'application/json',origin:'https://example.test'},body});assert.equal(response.status,403);assert.equal(rows.length,3);
  response=await fetch(`${base}/api/v1/admin/csrf`);assert.equal(response.status,200);const token=(await response.json()).data.csrfToken,cookie=response.headers.get('set-cookie').split(';')[0],headers={'content-type':'application/json',origin:'https://example.test','x-csrf-token':token,cookie};
  signedIn=false;response=await fetch(url,{method:'PUT',headers,body});assert.equal(response.status,401);signedIn=true;
  response=await fetch(url,{method:'PUT',headers,body});assert.equal(response.status,403);assert.equal(rows.length,3);
  review=true;response=await fetch(url,{method:'PUT',headers,body});assert.equal(response.status,204);assert.deepEqual(rows.map(row=>row.id),[other]);
  response=await fetch(url,{method:'PUT',headers,body});assert.equal(response.status,404);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});

test('public comment avatar is scoped to an approved comment and its public ancestors',async()=>{
 const comment='44444444-4444-4444-8444-444444444444',parent='55555555-5555-4555-8555-555555555555';let mode='public',reads=0;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){
  if(sql.includes('FROM podcasts p JOIN'))return [mode==='unpublished'?[]:[{authorId:user}]];
  if(sql.includes('u.avatar_photo_key AS photoKey'))return [mode==='hidden'?[]:[{parentId:parent,photoKey:mode==='no-photo'?null:'private-storage-key'}]];
  if(sql.startsWith('SELECT parent_id'))return [mode==='hidden-parent'?[]:[{parentId:null}]];throw Error(sql);
 }};const pool={async getConnection(){return conn}},photos={async read(key){reads++;assert.equal(key,'private-storage-key');return Buffer.from('image')},async allow(){return true},async save(){return true},async remove(){}};
 const auth={requireAuthenticated(){return (_req,_res,next)=>next()},require(){return (_req,_res,next)=>next()}};
 const server=createApp(['https://example.test'],{podcastPublicMediaPool:pool,authorization:auth,commentRateKey:Buffer.alloc(32,1),avatarPhotos:photos}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api/v1/comments/${podcast}/${comment}/author-photo`;
 try{let res=await fetch(base);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/webp');assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(await res.text(),'image');for(mode of ['hidden','hidden-parent','unpublished','no-photo']){res=await fetch(base);assert.equal(res.status,404)}assert.equal(reads,1);res=await fetch(base.replace(comment,'invalid'));assert.equal(res.status,404);assert.equal(reads,1)}finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});

test('HTTP creation rejects replies to replies even when their author is the recorder',async()=>{
 const reply='44444444-4444-4444-8444-444444444444',root='55555555-5555-4555-8555-555555555555';let inserted=0;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){
  if(sql.startsWith('INSERT INTO auth_rate_limits'))return [{affectedRows:1}];if(sql.startsWith('SELECT attempts'))return [[{attempts:1,expires_at:new Date(Date.now()+3600000)}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:user}]];if(sql.includes('SELECT p.author_id AS authorId'))return [[{authorId:user}]];
  if(sql.startsWith('SELECT id,parent_id AS parentId FROM comments'))return [[{id:reply,parentId:root}]];if(sql.startsWith('INSERT INTO comments')){inserted++;return [{affectedRows:1}]}throw Error(sql);
 }};
 const pool={async getConnection(){return conn}},auth={requireAuthenticated(){return (_req,res,next)=>{res.locals.principal={user:{id:user},sessionId:session};next()}}};
 const server=createApp(['https://example.test'],{podcastPublicMediaPool:pool,authorization:auth,commentRateKey:Buffer.alloc(32,1)}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{let res=await fetch(`${base}/api/v1/comments/csrf`);const token=(await res.json()).data.csrfToken,cookie=res.headers.get('set-cookie').split(';')[0];res=await fetch(`${base}/api/v1/comments/${podcast}`,{method:'POST',headers:{'content-type':'application/json',origin:'https://example.test','x-csrf-token':token,cookie},body:JSON.stringify({body:'Nested',parentId:reply})});assert.equal(res.status,409);assert.equal((await res.json()).error.code,'PARENT_UNAVAILABLE');assert.equal(inserted,0)}finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
