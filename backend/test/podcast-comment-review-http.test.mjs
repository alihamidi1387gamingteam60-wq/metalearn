import {test} from 'node:test';import assert from 'node:assert/strict';import {createApp} from '../dist/app.js';
const user='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222',podcast='33333333-3333-4333-8333-333333333333',approved='44444444-4444-4444-8444-444444444444',rejected='55555555-5555-4555-8555-555555555555';
test('review HTTP publishes approved comments and permanently rejects only pending comments',async()=>{
 let signedIn=true,allowed=false;const rows=[{id:approved,parentId:null,authorId:'other',body:'approve me',status:'pending'},{id:rejected,parentId:null,authorId:'other',body:'reject me',status:'pending'}];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:user}]];if(sql.startsWith('SELECT 1 FROM user_role_assignments'))return [[]];if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id'))return [allowed?[{}]:[]];
  if(sql.startsWith('SELECT id,author_id AS authorId FROM podcasts'))return [[{id:podcast}]];
  if(sql.includes('FROM podcasts p JOIN podcast_publications'))return [[{authorId:'other'}]];
  if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId,status'))return [rows.filter(row=>row.id===args[1])];
  if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [[{podcast_id:podcast}]];
  if(sql.startsWith('UPDATE comments')){const row=rows.find(row=>row.id===args[0]);if(row)row.status='approved';return [{affectedRows:row?1:0}]}
  if(sql.includes('parent_id IN'))return [[]];if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId'))return [rows.filter(row=>row.id===args[1])];
  if(sql.startsWith('DELETE FROM comments')){const ids=args.slice(1),before=rows.length;for(let i=rows.length-1;i>=0;i--)if(ids.includes(rows[i].id))rows.splice(i,1);return [{affectedRows:before-rows.length}]}
  if(sql.includes('SELECT COUNT(*) AS total FROM comments'))return [[{total:rows.filter(row=>row.status==='approved').length}]];
  if(sql.includes('FROM comments c JOIN users u')&&sql.includes('JOIN podcast_publications pub'))return [rows.filter(row=>row.status===args[0]).map(row=>({...row,podcastId:podcast,authorName:'Author'}))];
  if(sql.includes('FROM comments c JOIN users u')&&sql.includes('JOIN podcasts p'))return [rows.filter(row=>row.status==='approved').map(row=>({...row,createdAt:new Date(),authorName:'Author',avatarId:null,hasReplies:0,hasPhoto:0,highlighted:0}))];
  throw Error(sql);
 }};
 const pool={async getConnection(){return conn}},auth={requireAuthenticated(){return (_req,res,next)=>{if(!signedIn)return res.sendStatus(401);res.locals.principal={user:{id:user},sessionId:session};next()}}};const server=createApp(['https://example.test'],{authorization:auth,podcastPublicMediaPool:pool,commentRateKey:Buffer.alloc(32,1)}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{let res=await fetch(`${base}/api/v1/admin/csrf`);const token=(await res.json()).data.csrfToken,cookie=res.headers.get('set-cookie').split(';')[0],headers={'content-type':'application/json',origin:'https://example.test','x-csrf-token':token,cookie};const review=(id,action,h=headers)=>fetch(`${base}/api/v1/admin/comments/${podcast}/${id}`,{method:'PUT',headers:h,body:JSON.stringify({action})});
  res=await review(approved,'approve',{'content-type':'application/json',origin:'https://example.test'});assert.equal(res.status,403);signedIn=false;res=await review(approved,'approve');assert.equal(res.status,401);signedIn=true;res=await review(approved,'approve');assert.equal(res.status,403);assert.equal(rows[0].status,'pending');allowed=true;
  res=await review(approved,'approve');assert.equal(res.status,204);res=await fetch(`${base}/api/v1/comments/${podcast}`);assert.deepEqual((await res.json()).data.items.map(row=>row.id),[approved]);res=await fetch(`${base}/api/v1/admin/comments?status=approved`);assert.deepEqual((await res.json()).data.items.map(row=>row.id),[approved]);
  res=await review(approved,'reject');assert.equal(res.status,409);assert.equal(rows.length,2);res=await review(rejected,'reject');assert.equal(res.status,204);assert.deepEqual(rows.map(row=>row.id),[approved]);res=await fetch(`${base}/api/v1/admin/comments?status=pending`);assert.deepEqual((await res.json()).data.items,[]);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
