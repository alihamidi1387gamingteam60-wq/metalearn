import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {createArticleImageStorage} from '../dist/modules/cms/content/articles/services/article-image-storage.js';
import {createArticleCreateService} from '../dist/modules/cms/content/articles/services/article-create-service.js';
const ids={author:'11111111-1111-4111-8111-111111111111',session:'22222222-2222-4222-8222-222222222222',article:'33333333-3333-4333-8333-333333333333',published:'44444444-4444-4444-8444-444444444444',cover:'55555555-5555-4555-8555-555555555555',working:'66666666-6666-4666-8666-666666666666'};
const actor={userId:ids.author,sessionId:ids.session},doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]},options={id:ids.article,publishedRevisionId:ids.published,workingRevisionId:null};
function setup(key,{owner=false,canEditOthers=false}={}){
 const row={authorId:ids.author,revisionId:null,status:null,publishedId:ids.published,slug:'article',title:'Title',description:'Description',tagsJson:'["#tag"]',contentJson:JSON.stringify(doc),coverId:ids.cover};const calls=[];let rollbacks=0;
 const conn={async beginTransaction(){},async commit(){},async rollback(){rollbacks++},release(){},async execute(sql,args=[]){calls.push({sql,args});
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId,isOwner:owner?1:0,canCreate:0,canEditOthers:canEditOthers?1:0}]];
  if(sql.includes('FROM articles a JOIN article_revisions r ON r.id=a.published_revision_id'))return [[row]];
  if(sql.startsWith('SELECT m.id,m.storage_key'))return [[{id:ids.cover,storageKey:key,isCover:1}]];
  if(sql.startsWith('SELECT related_article_id'))return [[]];
  return [{affectedRows:1}];
 }};return {pool:{getConnection:async()=>conn},row,calls,get rollbacks(){return rollbacks}};
}
test('published edits enforce ownership, optimistic revisions and real changes while preserving the public revision',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-edit-'));try{
  const image=await sharp({create:{width:4,height:4,channels:3,background:'#777'}}).png().toBuffer(),store=createArticleImageStorage(dir),file=await store.save(image),cover=await store.read(file.key);
  const data={title:'Title',description:'Description',slug:'article',tags:['#tag'],related:[],confirmation:'ارسال برای بررسی',content:doc};
  const db=setup(file.key),svc=createArticleCreateService(db.pool,Buffer.alloc(32),dir);
  await assert.rejects(svc.submit(actor,data,cover,[],{edit:options}),e=>e.code==='NO_CHANGES');assert.deepEqual(await readdir(dir),[`${file.key}.webp`]);
  db.row.authorId='77777777-7777-4777-8777-777777777777';await assert.rejects(svc.submit(actor,{...data,title:'Changed'},cover,[],{edit:options}),e=>e.code==='FORBIDDEN');db.row.authorId=actor.userId;
  db.row.status='pending';db.row.revisionId=ids.working;await assert.rejects(svc.submit(actor,{...data,title:'Changed'},cover,[],{edit:{...options,workingRevisionId:ids.working}}),e=>e.code==='CONFLICT');db.row.status=null;db.row.revisionId=null;
  const before=db.calls.length,result=await svc.submit(actor,{...data,title:'Changed',slug:'proposed'},cover,[],{edit:options});assert.equal(result.status,'pending');const writes=db.calls.slice(before);assert.equal(writes.some(x=>x.sql.startsWith('UPDATE articles SET slug=')),false);const revision=writes.find(x=>x.sql.startsWith('INSERT INTO article_revisions'));assert.equal(JSON.parse(revision.args[4]).slug,'proposed');assert.equal(revision.args[6],ids.cover);assert.equal(writes.filter(x=>x.sql.startsWith('INSERT INTO article_media')).length,0);assert.ok(writes.some(x=>x.sql.includes("working_status='pending'")));
  const other=setup(file.key,{canEditOthers:true});other.row.authorId='77777777-7777-4777-8777-777777777777';const otherService=createArticleCreateService(other.pool,Buffer.alloc(32),dir);assert.equal((await otherService.submit(actor,{...data,title:'Other edit'},cover,[],{edit:options})).status,'pending');
  const draft=setup(file.key,{canEditOthers:true});draft.row.authorId=other.row.authorId;const saved=await createArticleCreateService(draft.pool,Buffer.alloc(32),dir).submit(actor,{...data,title:'Draft edit',confirmation:'draft'},cover,[],{draft:true,edit:options});assert.equal(saved.status,'draft');assert.ok(draft.calls.some(x=>x.sql.includes("working_status='draft'")&&x.args[1]===actor.userId));
  for(const authorId of [actor.userId,'77777777-7777-4777-8777-777777777777']){const owner=setup(file.key,{owner:true});owner.row.authorId=authorId;const direct=await createArticleCreateService(owner.pool,Buffer.alloc(32),dir).submit(actor,{...data,title:'Changed',slug:'new',confirmation:'تایید نهایی'},cover,[],{edit:options});assert.equal(direct.status,'published');assert.ok(owner.calls.some(x=>x.sql.startsWith('UPDATE articles SET slug=')));assert.ok(owner.calls.some(x=>x.sql.includes('published_revision_id=?')));assert.ok(!owner.calls.some(x=>x.sql.includes("working_status='pending'")));}
  const ownerWrong=setup(file.key,{owner:true});await assert.rejects(createArticleCreateService(ownerWrong.pool,Buffer.alloc(32),dir).submit(actor,{...data,title:'Changed'},cover,[],{edit:options}),e=>e.code==='CONFIRMATION');assert.ok(!ownerWrong.calls.some(x=>x.sql.includes("working_status='pending'")));
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('reviewer edits and publishes only another actor’s current pending revision',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-review-edit-'));try{
  const store=createArticleImageStorage(dir),image=await sharp({create:{width:4,height:4,channels:3,background:'#777'}}).png().toBuffer(),file=await store.save(image),cover=await store.read(file.key);
  let author='77777777-7777-4777-8777-777777777777',submitter='88888888-8888-4888-8888-888888888888',revision=ids.working,canReview=true,commits=0;const calls=[];
  const conn={async beginTransaction(){},async commit(){commits++},async rollback(){},release(){},async execute(sql,args=[]){calls.push({sql,args});
   if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
   if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId,isOwner:0,canCreate:0,canEditOthers:0,canReview:canReview?1:0}]];
   if(sql.includes('a.working_revision_id AS revisionId,a.working_status AS status')&&sql.includes('FROM articles a WHERE'))return [[{authorId:author,submitterId:submitter,revisionId:revision,status:'pending'}]];
   if(sql.startsWith('SELECT m.id,m.storage_key'))return [[{id:ids.cover,storageKey:file.key,isCover:1}]];
   return [{affectedRows:1}];
  }};
  const svc=createArticleCreateService({getConnection:async()=>conn},Buffer.alloc(32),dir),data={title:'Revised',description:'Description',slug:'new-slug',tags:['#tag'],related:[],confirmation:'تایید نهایی',content:doc},opts={review:{id:ids.article,revisionId:ids.working}};
  canReview=false;await assert.rejects(svc.submit(actor,data,cover,[],opts),{code:'FORBIDDEN'});canReview=true;
  author=actor.userId;await assert.rejects(svc.submit(actor,data,cover,[],opts),{code:'FORBIDDEN'});author='77777777-7777-4777-8777-777777777777';
  submitter=actor.userId;await assert.rejects(svc.submit(actor,data,cover,[],opts),{code:'FORBIDDEN'});submitter='88888888-8888-4888-8888-888888888888';
  revision=ids.published;await assert.rejects(svc.submit(actor,data,cover,[],opts),{code:'CONFLICT'});revision=ids.working;
  const start=calls.length,result=await svc.submit(actor,data,cover,[],opts),writes=calls.slice(start);assert.equal(result.status,'published');assert.equal(commits,1);
  assert.ok(writes.some(q=>q.sql.startsWith('UPDATE articles SET slug=')));assert.ok(writes.some(q=>q.sql.includes('published_revision_id=?')));assert.equal(writes.find(q=>q.sql.startsWith('INSERT INTO article_revisions')).args[6],ids.cover);
 }finally{await rm(dir,{recursive:true,force:true})}
});
