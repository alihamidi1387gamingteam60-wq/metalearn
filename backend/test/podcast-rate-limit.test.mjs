import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPodcastUploadService} from '../dist/modules/cms/content/podcasts/services/podcast-upload-service.js';

const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rev='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',actor={userId:'user',sessionId:'session'};
test('staging, creation and edit have independent bounded per-user buckets; pending and unauthorized edits are denied',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'podcast-rate-')),buckets=new Map(),queries=[];let active=true,pending=false;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){queries.push(sql);
  if(sql.startsWith('INSERT INTO auth_rate_limits')){const key=args[0].toString('hex'),now=args[2].getTime(),prior=buckets.get(key);buckets.set(key,!prior||prior.expires_at.getTime()<=now?{attempts:1,expires_at:args[1]}:{...prior,attempts:prior.attempts+1});return [{affectedRows:1}]}
  if(sql.startsWith('SELECT attempts, expires_at'))return [[buckets.get(args[0].toString('hex'))]];
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id,'))return [active?[{isOwner:0,isAdmin:1,canEditOthers:0}]:[]];
  if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:'user',revisionId:rev}]];
  if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_working_copies'))return [pending?[{revisionId:rev}]:[]];
  throw Error(sql);
 }};
 const pool={async getConnection(){return conn},async execute(){return [active?[{id:'user'}]:[]]}};
 try{const service=createPodcastUploadService(pool,Buffer.alloc(32,1),directory);
  for(let i=0;i<12;i++)assert.equal(await service.allow(actor,'stage'),'ok');assert.equal(await service.allow(actor,'stage'),'limited');
  for(let i=0;i<12;i++)assert.equal(await service.allow(actor,'create'),'ok');assert.equal(await service.allow(actor,'create'),'limited');
  for(let i=0;i<30;i++)assert.deepEqual(await service.allowEdit(actor,id),{status:'ok'});
  const blocked=await service.allowEdit(actor,id);assert.equal(blocked.status,'limited');assert.ok(blocked.retryAfterSeconds>=1&&blocked.retryAfterSeconds<=600);assert.equal(buckets.size,3);
  assert.ok(!queries.some(q=>q.startsWith('SELECT t.name')||q.startsWith('SELECT p.id,r.title')));
  const before=[...buckets.values()].map(x=>x.attempts);pending=true;await assert.rejects(service.allowEdit(actor,id),{code:'CONFLICT'});pending=false;active=false;await assert.rejects(service.allowEdit(actor,id),{code:'FORBIDDEN'});assert.equal(await service.allow(actor,'stage'),'forbidden');assert.deepEqual([...buckets.values()].map(x=>x.attempts),before);
 }finally{await rm(directory,{recursive:true,force:true})}
});

test('HTTP edit intake remains usable after the audio bucket is exhausted and returns a precise 429 before claiming audio',async()=>{
 const {createApp}=await import('../dist/app.js'),{createAuthorization}=await import('../dist/modules/authorization/middleware/authorization.js');
 const directory=await mkdtemp(join(tmpdir(),'podcast-http-rate-')),buckets=new Map();let claims=0;
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.startsWith('INSERT INTO auth_rate_limits')){const key=args[0].toString('hex'),previous=buckets.get(key);buckets.set(key,previous?{...previous,attempts:previous.attempts+1}:{attempts:1,expires_at:args[1]});return [{affectedRows:1}]}
  if(sql.startsWith('SELECT attempts, expires_at'))return [[buckets.get(args[0].toString('hex'))]];
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT u.id,'))return [[{isOwner:0,isAdmin:1,canEditOthers:0}]];
  if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:'user',revisionId:rev}]];if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_working_copies'))return [[]];throw Error(sql);
 }};const pool={async getConnection(){return conn},async execute(){return [[{id:'user'}]]}},service=createPodcastUploadService(pool,Buffer.alloc(32,1),directory);
 service.temporary.claim=async()=>{claims++;return null};const origin='http://localhost:3000',authorization=createAuthorization(async token=>token==='ok'?{user:{id:'user'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+120000)}:null,false);
 const server=createApp([origin],{authorization,podcastUpload:service,logSink:()=>{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{for(let i=0;i<13;i++)await service.allow(actor,'stage');const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`,csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Origin:origin,Cookie:`${cookie}; metalearn-access=ok`,'X-CSRF-Token':token};
  const form=()=>{const f=new FormData();f.set('metadata','{');f.set('expectedRevision',rev);f.set('stagedAudio','x');return f};
  for(let i=0;i<30;i++){const r=await fetch(`${base}/podcasts/edit/${id}`,{method:'POST',headers,body:form()});assert.equal(r.status,400)}
  const blocked=await fetch(`${base}/podcasts/edit/${id}`,{method:'POST',headers,body:form()});assert.equal(blocked.status,429);assert.ok(Number(blocked.headers.get('retry-after'))>0);assert.equal((await blocked.json()).error.code,'RATE_LIMITED');assert.equal(claims,0);
 }finally{await new Promise(r=>server.close(r));await rm(directory,{recursive:true,force:true})}
});
