import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPodcastOwnerService} from '../dist/modules/cms/content/podcasts/services/podcast-owner-service.js';
const revision='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222',actor={userId:'reviewer',sessionId:'session'};
test('comparison reads public and pending snapshots under review authorization without revealing media keys',async()=>{
 let granted=true,published=true,pending=true;const queries=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){queries.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [[]];
  if(sql.includes('g.permission=?'))return [granted&&args[0]==='podcasts:approve'?[{id:'reviewer'}]:[]];
  if(sql.startsWith('SELECT pub.revision_id AS publishedRevision'))return [published?[{publishedRevision:'old',sameAudio:0,sameCover:1}]:[]];
  if(sql.startsWith('SELECT r.audio_key AS audioKey'))return [[{audioKey:'private',audioFormat:'mp3',coverKey:'private'}]];
  if(sql.includes('FROM podcasts p LEFT JOIN podcast_publications')){const working=sql.includes('COALESCE(w.revision_id,pub.revision_id)');return [[{id,revisionId:working?revision:'old',title:working?'New':'Old',description:'Description',status:working?(pending?'pending':'published'):'published',authorId:'author',submitterId:'editor',authorName:'Author'}]]}
  if(sql.includes("JOIN user_role_assignments r")&&!sql.includes('admin_permission_grants'))return [[]];
  if(sql.startsWith('SELECT t.name'))return [[{name:'#tag'}]];
  if(sql.startsWith('SELECT p.id,r.title'))return [[]];throw Error(sql)
 }};
 const service=createPodcastOwnerService({async getConnection(){return conn}}),result=await service.comparison(actor,id,revision);
 assert.equal(result.before.title,'Old');assert.equal(result.after.title,'New');assert.deepEqual(result.mediaChanged,{audio:true,cover:false});assert.equal(JSON.stringify(result).includes('private'),false);assert.equal('revisionId' in result.before,false);
 assert.equal((await service.comparisonMedia(actor,id,revision,'before')).audioKey,'private');assert.ok(queries.some(([q])=>q.includes('r.id=pub.revision_id')));await service.comparisonMedia(actor,id,revision,'after');assert.ok(queries.some(([q,a])=>q.includes('r.id=?')&&a[0]===revision));
 await assert.rejects(service.comparison(actor,id,'stale'),{code:'CONFLICT'});await assert.rejects(service.comparisonMedia(actor,id,'stale','after'),{code:'CONFLICT'});pending=false;await assert.rejects(service.comparison(actor,id,revision),{code:'CONFLICT'});pending=true;published=false;assert.equal(await service.comparison(actor,id,revision),null);granted=false;await assert.rejects(service.comparison(actor,id,revision),{code:'FORBIDDEN'});
});

test('comparison HTTP endpoints validate revisions, require authentication and do not cache',async()=>{
 const {createAuthorization}=await import('../dist/modules/authorization/middleware/authorization.js'),{createApp}=await import('../dist/app.js');const calls=[];
 const authorization=createAuthorization(async token=>token==='ok'?{user:{id:'reviewer'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={mediaDirectory:'/not-used',async comparison(...args){calls.push(args);return {before:{title:'Old'},after:{title:'New'},mediaChanged:{audio:false,cover:false}}},async comparisonMedia(...args){calls.push(args);return null}};
 const server=createApp([],{authorization,podcastOwner:service}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin/podcasts/review/${id}/comparison`,headers={Cookie:'metalearn-access=ok'};
  assert.equal((await fetch(`${base}?revision=${revision}`)).status,401);assert.equal((await fetch(`${base}?revision=bad`,{headers})).status,400);let response=await fetch(`${base}?revision=${revision}`,{headers});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal((await response.json()).data.before.title,'Old');assert.equal((await fetch(`${base}/after/audio?revision=${revision}`,{headers})).status,404);assert.equal(calls.at(-1)[3],'after');assert.equal((await fetch(`${base}/invalid/audio?revision=${revision}`,{headers})).status,400);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
