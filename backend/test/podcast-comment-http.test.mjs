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
  if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id'))return [review?[{}]:[]];
  if(sql.includes('SELECT p.author_id AS authorId FROM podcasts'))return [[{authorId:author}]];
  if(sql.startsWith('INSERT INTO comments')){inserts.push(args);return [{affectedRows:1}]}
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
 res=await fetch(`${base}/api/v1/admin/comments`);assert.equal(res.status,403);review=true;res=await fetch(`${base}/api/v1/admin/comments`);assert.equal(res.status,200);const queue=(await res.json()).data;assert.deepEqual(queue.items,[]);assert.equal(queue.totalPublished,4);
 res=await fetch(`${base}/api/v1/comments/${podcast}`);assert.equal(res.status,200);assert.deepEqual((await res.json()).data.items,[]);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
