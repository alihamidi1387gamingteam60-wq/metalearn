import { test } from 'node:test';
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import { createUserDeletion } from '../dist/modules/administration/services/user-deletion.js';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

const owner='11111111-1111-4111-8111-111111111111', target='22222222-2222-4222-8222-222222222222', photo='33333333-3333-4333-8333-333333333333';
function fixture(options={}) {
  const log=[];
  const conn={async beginTransaction(){log.push('begin')},async commit(){log.push('commit');if(options.commitFail)throw Error('commit failed')},async rollback(){log.push('rollback')},release(){log.push('release')},async execute(sql,args){log.push([sql,args]);if(sql.startsWith('SELECT DISTINCT podcast_id AS podcastId')||sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];if(sql.startsWith('SELECT p.user_id'))return [options.noOwner?[]:[{user_id:owner}]];if(sql.startsWith('SELECT display_name'))return [options.missing?[]:[{display_name:'Target',avatar_photo_key:options.photo?photo:null}]];if(options.sqlFail && sql.includes(options.sqlFail))throw Error('database failure');if(sql.startsWith('SELECT w.podcast_id AS podcastId'))return [[]];if(sql.startsWith('SELECT id FROM podcasts'))return [[]];return [{affectedRows:1}];}};
  const photos={async remove(key){log.push(['photo',key]);if(options.photoFail)throw Error('disk failure')}};
  return {log,remove:createUserDeletion({async getConnection(){return conn}},options.noStorage?undefined:photos)};
}
test('permanent deletion scopes and orders dependent records, removes the photo and commits',async()=>{
  const {log,remove}=fixture({photo:true});assert.equal(await remove({userId:owner,sessionId:owner},target,'Target'),'ok');
  const sql=log.filter(Array.isArray).map(x=>x[0]);
  for(const table of ['registration_flows','recovery_flows','password_reset_grants','auth_challenges','pending_contacts','security_notifications','refresh_tokens','auth_sessions','admin_permission_grants','admin_access','access_audit','demo_wallet_entries','user_role_assignments','password_credentials','external_identities','user_contacts','users']) assert.ok(sql.some(s=>s.includes(table)),table);
  assert(sql.findIndex(x=>x.includes('admin_permission_grants'))<sql.findIndex(x=>x==='DELETE FROM admin_access WHERE user_id=?'));
  assert(sql.findIndex(x=>x.includes('refresh_tokens'))<sql.findIndex(x=>x==='DELETE FROM auth_sessions WHERE user_id=?'));
  assert.deepEqual(log.find(x=>Array.isArray(x)&&x[0]==='photo'),['photo',photo]);assert(log.indexOf('commit')>log.findIndex(x=>Array.isArray(x)&&x[0]==='photo'));
  for(const [sql,args] of log.filter(x=>Array.isArray(x)&&x[0].startsWith('DELETE')))assert(args.every(value=>value===target),sql);
});
test('deletion denies stale name, owner, revoked actor and missing account, without deletion',async()=>{
  for(const [options,id,name,expected] of [[{},owner,'Target','conflict'],[{},target,'Wrong','conflict'],[{noOwner:true},target,'Target','unauthorized'],[{missing:true},target,'Target','not_found']]){
    const {log,remove}=fixture(options);assert.equal(await remove({userId:owner,sessionId:owner},id,name),expected);assert(!log.some(x=>Array.isArray(x)&&x[0].startsWith('DELETE')));assert(log.includes('rollback'));
  }
});
test('failure does not report success; SQL failure leaves photo alone; storage failure rolls back',async()=>{
  for(const options of [{photo:true,sqlFail:'demo_wallet_entries'},{photo:true,photoFail:true},{photo:true,noStorage:true},{photo:true,commitFail:true}]){
    const {log,remove}=fixture(options);await assert.rejects(remove({userId:owner,sessionId:owner},target,'Target'));assert.equal(log.includes('rollback'),!options.commitFail);if(options.sqlFail||options.noStorage)assert(!log.some(x=>Array.isArray(x)&&x[0]==='photo'));
  }
});
test('deletion HTTP endpoint requires CSRF, owner and strict name confirmation',async()=>{
  let roles=['owner'],calls=[],outcome='ok';const authorization=createAuthorization(async token=>token==='valid'?{user:{id:owner},sessionId:owner,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async deleteAccount(...args){calls.push(args);return outcome}};const origin='http://localhost:3000';const server=createApp([origin],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try {const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`;const csrf=await fetch(base+'/csrf',{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0];const headers={Origin:origin,Cookie:`${cookie}; metalearn-access=valid`,'X-CSRF-Token':token,'Content-Type':'application/json'};const send=(data,h=headers)=>fetch(`${base}/users/${target}`,{method:'DELETE',headers:h,body:JSON.stringify(data)});
    assert.equal((await send({confirmName:'Target'},{...headers,'X-CSRF-Token':'bad'})).status,403);roles=['admin'];assert.equal((await send({confirmName:'Target'})).status,403);roles=['owner'];assert.equal((await send({confirmName:'Target',extra:true})).status,400);assert.equal((await send({})).status,400);assert.equal((await send({confirmName:'Target'})).status,204);assert.deepEqual(calls,[[{userId:owner,sessionId:owner},target,'Target']]);outcome='cleanup_incomplete';const partial=await send({confirmName:'Target'});assert.equal(partial.status,200);assert.equal((await partial.json()).data.cleanupComplete,false);
  }finally{await new Promise(r=>server.close(r))}
});


test('account deletion removes owned revisions and unshared media but preserves shared media; journal reports failure',async()=>{
 const audio='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',cover='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',podcast='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
 for(const fail of [false,true]){
  const dir=await mkdtemp(join(tmpdir(),'user-podcast-delete-')),events=[];
  try {
   await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');
   if(fail)await mkdir(join(dir,'covers',`${cover}.webp`));else await writeFile(join(dir,'covers',`${cover}.webp`),'cover');
   const conn={async beginTransaction(){events.push('begin')},async commit(){events.push('commit')},async rollback(){events.push('rollback')},release(){},async execute(sql,args){events.push([sql,args]);
    if(sql.startsWith('SELECT DISTINCT podcast_id AS podcastId')||sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
    if(sql.startsWith('SELECT p.user_id'))return [[{user_id:owner}]];if(sql.startsWith('SELECT display_name'))return [[{display_name:'Target',avatar_photo_key:null}]];
    if(sql.startsWith('SELECT w.podcast_id AS podcastId'))return [[]];if(sql.startsWith('SELECT id FROM podcasts'))return [[{id:podcast}]];if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]];
    if(sql.startsWith('SELECT DISTINCT rt.tag_id'))return [[]];return [{affectedRows:1}];
   }};
   const pool={async getConnection(){return conn},async execute(sql,args){events.push([sql,args]);return [args[0]===audio?[{id:'shared'}]:[]]}};
   assert.equal(await createUserDeletion(pool,undefined,dir)({userId:owner,sessionId:owner},target,'Target'),fail?'cleanup_incomplete':'ok');
   assert.equal((await readFile(join(dir,'audio',`${audio}.mp3`))).toString(),'audio');
   if(!fail)await assert.rejects(readFile(join(dir,'covers',`${cover}.webp`)),{code:'ENOENT'});
   assert.equal((await readdir(join(dir,'deletion-journal'))).length,fail?1:0);
   assert.ok(events.findIndex(e=>Array.isArray(e)&&e[0].startsWith('DELETE FROM podcasts WHERE'))<events.findIndex(e=>Array.isArray(e)&&e[0]==='DELETE FROM users WHERE id=?'));
   assert.ok(events.some(e=>Array.isArray(e)&&e[0]==='UPDATE podcast_publications SET published_by=NULL WHERE published_by=?'));
   assert.ok(events.indexOf('commit')<events.findIndex(e=>Array.isArray(e)&&e[0].startsWith('SELECT id FROM podcast_revisions WHERE')));
  }finally{await rm(dir,{recursive:true,force:true})}
 }
});

test('uncertain commit leaves owned podcast media and recovery journal untouched',async()=>{
 const audio='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',podcast='cccccccc-cccc-4ccc-8ccc-cccccccccccc',dir=await mkdtemp(join(tmpdir(),'uncertain-user-delete-'));
 try {
  await mkdir(join(dir,'audio'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');let checked=false;
  const conn={async beginTransaction(){},async commit(){throw Error('uncertain')},async rollback(){throw Error('must not rollback uncertain commit')},release(){},async execute(sql){
   if(sql.startsWith('SELECT DISTINCT podcast_id AS podcastId')||sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
   if(sql.startsWith('SELECT p.user_id'))return [[{user_id:owner}]];if(sql.startsWith('SELECT display_name'))return [[{display_name:'Target',avatar_photo_key:null}]];
   if(sql.startsWith('SELECT w.podcast_id AS podcastId'))return [[]];if(sql.startsWith('SELECT id FROM podcasts'))return [[{id:podcast}]];if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:null}]];
   if(sql.startsWith('SELECT DISTINCT rt.tag_id'))return [[]];return [{affectedRows:1}];
  }};
  const pool={async getConnection(){return conn},async execute(){checked=true;return [[]]}};
  await assert.rejects(createUserDeletion(pool,undefined,dir)({userId:owner,sessionId:owner},target,'Target'),/uncertain/);
  assert.equal(checked,false);assert.equal((await readdir(join(dir,'deletion-journal'))).length,1);assert.equal((await readFile(join(dir,'audio',`${audio}.mp3`))).toString(),'audio');
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('deleting an editor removes their pending revision without deleting another author’s podcast or publication',async()=>{
 const podcast='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',revision='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',events=[];
 const conn={async beginTransaction(){},async commit(){events.push(['commit'])},async rollback(){events.push(['rollback'])},release(){},async execute(sql,args){events.push([sql,args]);
  if(sql.startsWith('SELECT DISTINCT podcast_id AS podcastId')||sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
  if(sql.startsWith('SELECT p.user_id'))return [[{user_id:owner}]];
  if(sql.startsWith('SELECT display_name'))return [[{display_name:'Target',avatar_photo_key:null}]];
  if(sql.startsWith('SELECT id FROM podcasts'))return [[]];
  if(sql.startsWith('SELECT w.podcast_id AS podcastId'))return [[{podcastId:podcast,revisionId:revision}]];
  if(sql.startsWith('SELECT revision_id AS revisionId'))return [[{revisionId:'public-revision'}]];
  if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:null,audioFormat:null,coverKey:null}]];
  if(sql.startsWith('SELECT tag_id AS id'))return [[]];
  return [{affectedRows:1}];
 }};
 const dir=await mkdtemp(join(tmpdir(),'editor-delete-'));
 try{const pool={async getConnection(){return conn},async execute(){return [[]]}};assert.equal(await createUserDeletion(pool,undefined,dir)({userId:owner,sessionId:owner},target,'Target'),'ok');
 assert.ok(events.some(([sql,args])=>sql==='DELETE FROM podcast_revisions WHERE id=? AND podcast_id=?'&&args[0]===revision&&args[1]===podcast));
 assert.ok(!events.some(([sql])=>sql==='DELETE FROM podcasts WHERE id=?'||sql==='DELETE FROM podcast_publications WHERE podcast_id=?'));
 }finally{await rm(dir,{recursive:true,force:true})}
});
