import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,readdir,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createArticleDeleteService,ArticleDeleteError} from '../dist/modules/cms/content/articles/services/article-delete-service.js';
const actor={userId:'user',sessionId:'session'},id='11111111-1111-4111-8111-111111111111',rev='22222222-2222-4222-8222-222222222222',work='33333333-3333-4333-8333-333333333333',keys=['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555'];
function setup(mediaKeys=keys){
 let state={exists:true,media:[...mediaKeys]},allowed=true,failCommit=false,failStatement=false,shared=false,waitRef=null,author='user',owner=false,canDeleteOthers=false,cleanupStarted;const started=new Promise(resolve=>{cleanupStarted=resolve});const log=[];
 const pool={async getConnection(){let staged;return {async beginTransaction(){staged=structuredClone(state)},async commit(){if(failCommit)throw Error('lost commit');state=staged},async rollback(){},release(){},async execute(sql,args=[]){log.push(sql);
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id,'))return [allowed?[{id:'user',isOwner:owner?1:0,canDeleteOthers:canDeleteOthers?1:0}]:[]];
  if(sql.startsWith('SELECT a.author_id')){assert.deepEqual(args,[id]);return [staged.exists?[{authorId:author,revisionId:rev,workingRevisionId:work,title:'Title'}]:[]]};
  if(sql.startsWith('SELECT storage_key AS storageKey'))return [staged.media.map(storageKey=>({storageKey}))];
  if(sql.startsWith('DELETE FROM article_related')&&failStatement)throw Error('db failed');
  if(sql.startsWith('DELETE FROM article_media')){staged.media=[];return [[]]}
  if(sql.startsWith('DELETE FROM articles')){staged.exists=false;return [[]]}
  return [[]];
 }}},async execute(sql,args){log.push(sql);if(sql.startsWith('SELECT id FROM article_media')){cleanupStarted();if(waitRef)await waitRef;return [shared?[{id:'other'}]:[]]}throw Error(sql)}};
 return {pool,log,state:()=>state,allow:v=>allowed=v,commitError:v=>failCommit=v,statementError:v=>failStatement=v,shared:v=>shared=v,waitFor:p=>waitRef=p,author:v=>author=v,owner:v=>owner=v,canDeleteOthers:v=>canDeleteOthers=v,started};
}
const missing=async path=>assert.rejects(readFile(path),e=>e.code==='ENOENT');
const journals=async dir=>readdir(join(dir,'deletion-journal')).catch(e=>e.code==='ENOENT'?[]:Promise.reject(e));
test('deletion authorizes, compares revisions and title, commits first and waits for every registered image',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  const allKeys=[...keys,...Array.from({length:24},()=>randomUUID())];for(const k of allKeys)await writeFile(join(dir,`${k}.webp`),'image');const env=setup(allKeys),service=createArticleDeleteService(env.pool,dir);
  env.allow(false);await assert.rejects(service.remove(actor,id,rev,work,'Title'),e=>e instanceof ArticleDeleteError&&e.code==='FORBIDDEN');env.allow(true);
  await assert.rejects(service.remove(actor,id,rev,null,'Title'),e=>e.code==='CONFLICT');await assert.rejects(service.remove(actor,id,rev,work,'wrong'),e=>e.code==='CONFLICT');
  env.statementError(true);await assert.rejects(service.remove(actor,id,rev,work,'Title'));assert.equal(env.state().exists,true);assert.deepEqual(await journals(dir),[]);for(const k of allKeys)await readFile(join(dir,`${k}.webp`));env.statementError(false);
  let release;env.waitFor(new Promise(resolve=>{release=resolve}));let finished=false;const task=service.remove(actor,id,rev,work,'Title').then(result=>{finished=true;return result});
  // Wait until transaction commits and cleanup begins, without relying on a fixed delay.
  await env.started;
  assert.equal(env.state().exists,false);assert.equal(finished,false);const paths=await journals(dir);assert.equal(paths.length,1);assert.deepEqual(JSON.parse(await readFile(join(dir,'deletion-journal',paths[0]),'utf8')),{articleId:id,keys:allKeys});
  release();assert.deepEqual(await task,{cleanupComplete:true});for(const k of allKeys)await missing(join(dir,`${k}.webp`));assert.deepEqual(await journals(dir),[]);assert.ok(env.log.some(q=>q.includes('DELETE FROM article_related WHERE article_id=? OR related_article_id=?')));
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('uncertain commit preserves the journal and all images; cleanup errors retain journal without reporting success',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  for(const k of keys)await writeFile(join(dir,`${k}.webp`),'image');const env=setup(),service=createArticleDeleteService(env.pool,dir);
  env.commitError(true);await assert.rejects(service.remove(actor,id,rev,work,'Title'),e=>e.code==='OUTCOME_UNCERTAIN');for(const k of keys)await readFile(join(dir,`${k}.webp`));assert.equal((await journals(dir)).length,1);env.commitError(false);
  env.shared(true);assert.deepEqual(await service.remove(actor,id,rev,work,'Title'),{cleanupComplete:false});assert.equal((await journals(dir)).length,2);for(const k of keys)await readFile(join(dir,`${k}.webp`));
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('failed file removal never reports complete and leaves the journal for reconciliation',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  await writeFile(join(dir,`${keys[0]}.webp`),'image');await mkdir(join(dir,`${keys[1]}.webp`));const env=setup(),service=createArticleDeleteService(env.pool,dir);
  assert.deepEqual(await service.remove(actor,id,rev,work,'Title'),{cleanupComplete:false});await missing(join(dir,`${keys[0]}.webp`));const names=await journals(dir);assert.equal(names.length,1);assert.deepEqual(JSON.parse(await readFile(join(dir,'deletion-journal',names[0]),'utf8')),{articleId:id,keys});
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('journal creation failure rolls back database changes and leaves all images untouched',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-'));try{
  for(const k of keys)await writeFile(join(dir,`${k}.webp`),'image');await writeFile(join(dir,'deletion-journal'),'not a directory');
  const env=setup();await assert.rejects(createArticleDeleteService(env.pool,dir).remove(actor,id,rev,work,'Title'));assert.equal(env.state().exists,true);for(const k of keys)await readFile(join(dir,`${k}.webp`));
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('foreign deletion needs its separate grant and checks the active session',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-delete-auth-'));try{
  for(const k of keys)await writeFile(join(dir,`${k}.webp`),'image');const env=setup();env.author('other-user');
  await assert.rejects(createArticleDeleteService(env.pool,dir).remove(actor,id,rev,work,'Title'),e=>e.code==='FORBIDDEN');
  assert.equal(env.state().exists,true);assert.deepEqual(env.state().media,keys);assert.deepEqual(await journals(dir),[]);for(const k of keys)await readFile(join(dir,`${k}.webp`));
  assert.equal(env.log.some(sql=>sql.startsWith('DELETE FROM')),false);
  env.canDeleteOthers(true);assert.deepEqual(await createArticleDeleteService(env.pool,dir).remove(actor,id,rev,work,'Title'),{cleanupComplete:true});assert.equal(env.state().exists,false);
 }finally{await rm(dir,{recursive:true,force:true})}
});
