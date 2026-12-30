import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createArticleDeleteService,ArticleDeleteError} from '../dist/modules/cms/content/articles/services/article-delete-service.js';
const actor={userId:'user',sessionId:'session'},id='11111111-1111-4111-8111-111111111111',rev='22222222-2222-4222-8222-222222222222',work='33333333-3333-4333-8333-333333333333',keys=['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555'];
function setup(){
 let state={exists:true,jobs:[],media:[...keys]};let allowed=true,failCommit=false,failStatement=false,shared=false;const log=[];
 const pool={async getConnection(){let staged;return {async beginTransaction(){staged=structuredClone(state)},async commit(){if(failCommit)throw Error('lost commit');state=staged},async rollback(){},release(){},async execute(sql,args=[]){log.push(sql);
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id FROM users'))return [allowed?[{id:'user'}]:[]];
  if(sql.startsWith('SELECT a.published_revision_id'))return [staged.exists?[{revisionId:rev,workingRevisionId:work,title:'Title'}]:[]];
  if(sql.startsWith('SELECT storage_key AS storageKey'))return [staged.media.map(storageKey=>({storageKey}))];
  if(sql.startsWith('INSERT INTO article_deletion_jobs')){staged.jobs.push({id:args[0],articleId:args[1],keysJson:args[2],completedAt:null});return [[]]}
  if(sql.startsWith('DELETE FROM article_related')&&failStatement)throw Error('db failed');
  if(sql.startsWith('DELETE FROM article_media')){staged.media=[];return [[]]}
  if(sql.startsWith('DELETE FROM articles')){staged.exists=false;return [[]]}
  if(sql.startsWith('SELECT keys_json'))return [staged.jobs.filter(j=>j.id===args[0])];
  if(sql.startsWith('SELECT id FROM article_media'))return [shared?[{id:'other'}]:[]];
  if(sql.startsWith('UPDATE article_deletion_jobs')){staged.jobs.find(j=>j.id===args[0]).completedAt='done';return [[]]}
  if(sql.startsWith('SELECT completed_at'))return [staged.jobs.filter(j=>j.id===args[0])];
  return [[]];
 }}} ,async execute(sql,args){if(sql.startsWith('SELECT id FROM article_deletion_jobs'))return [state.jobs.filter(j=>!j.completedAt&&j.id>args[0]).map(j=>({id:j.id})).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,50)];throw Error(sql)}};
 return {pool,log,state:()=>state,allow:v=>allowed=v,commitError:v=>failCommit=v,statementError:v=>failStatement=v,shared:v=>shared=v};
}
const missing=async path=>assert.rejects(readFile(path),e=>e.code==='ENOENT');
test('deletion authorizes, compares both revisions and title, commits outbox before removing all media, and checks status',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  for(const k of keys)await writeFile(join(dir,`${k}.webp`),'image');const env=setup(),service=createArticleDeleteService(env.pool,dir);
  env.allow(false);await assert.rejects(service.remove(actor,id,rev,work,'Title'),e=>e instanceof ArticleDeleteError&&e.code==='FORBIDDEN');env.allow(true);
  await assert.rejects(service.remove(actor,id,rev,null,'Title'),e=>e.code==='CONFLICT');await assert.rejects(service.remove(actor,id,rev,work,'wrong'),e=>e.code==='CONFLICT');
  env.statementError(true);await assert.rejects(service.remove(actor,id,rev,work,'Title'));assert.equal(env.state().exists,true);assert.equal(env.state().jobs.length,0);for(const k of keys)assert.equal((await readFile(join(dir,`${k}.webp`))).toString(),'image');env.statementError(false);
  const result=await service.remove(actor,id,rev,work,'Title');assert.equal(result.cleanupComplete,true);assert.equal(env.state().exists,false);assert.deepEqual(JSON.parse(env.state().jobs[0].keysJson),keys);for(const k of keys)await missing(join(dir,`${k}.webp`));assert.deepEqual(await service.status(actor,result.jobId),{cleanupComplete:true});
  assert.ok(env.log.indexOf('INSERT INTO article_deletion_jobs (id,article_id,keys_json) VALUES (?,?,?)')<env.log.indexOf('DELETE FROM articles WHERE id=?'));assert.ok(env.log.some(q=>q.includes('DELETE FROM article_related WHERE article_id=? OR related_article_id=?')));
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('uncertain commit never deletes media; incomplete cleanup is durable and retried',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  for(const k of keys)await writeFile(join(dir,`${k}.webp`),'image');const env=setup(),service=createArticleDeleteService(env.pool,dir);
  env.commitError(true);await assert.rejects(service.remove(actor,id,rev,work,'Title'),e=>e.code==='OUTCOME_UNCERTAIN');for(const k of keys)await readFile(join(dir,`${k}.webp`));env.commitError(false);
  env.shared(true);const result=await service.remove(actor,id,rev,work,'Title');assert.equal(result.cleanupComplete,false);assert.equal(env.state().jobs.length,1);assert.deepEqual(await service.status(actor,result.jobId),{cleanupComplete:false});for(const k of keys)await readFile(join(dir,`${k}.webp`));
  env.shared(false);await service.processPending();assert.deepEqual(await service.status(actor,result.jobId),{cleanupComplete:true});for(const k of keys)await missing(join(dir,`${k}.webp`));
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('migration guard refuses unrecorded partial deletion outbox',async()=>{
 const {checkPartialArticleDeletionMigration}=await import('../dist/database/migration-safety.js');
 const conn={query:async()=>[[{created_at:'42'}]]};
 await checkPartialArticleDeletionMigration(conn,[],42);
 await assert.rejects(checkPartialArticleDeletionMigration(conn,['article_deletion_jobs','__drizzle_migrations'],43),/0028 is not recorded/);
 await checkPartialArticleDeletionMigration(conn,['article_deletion_jobs','__drizzle_migrations'],42);
});
