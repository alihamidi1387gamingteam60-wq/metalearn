import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {createArticleCreateService,ArticleCreateError,ArticleCreateUncertain} from '../dist/modules/cms/content/articles/services/article-create-service.js';
const actor={userId:'11111111-1111-4111-8111-111111111111',sessionId:'22222222-2222-4222-8222-222222222222'};
const data=(owner=true)=>({title:'Title',description:'Description',slug:'article-test',tags:['tag'],related:[],confirmation:owner?'تایید نهایی':'ارسال برای بررسی',content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]},{type:'image',attrs:{src:'upload:0',alt:'photo'}}]}});
function fake({owner=true,deny=false,failCommit=false,relatedMissing=false}={}){const calls=[];let rolled=0;const conn={async beginTransaction(){},async commit(){if(failCommit)throw Error('connection lost')},async rollback(){rolled++},release(){},async execute(sql,args=[]){calls.push({sql,args});if(sql.includes('FROM platform_owner WHERE'))return [[{user_id:'owner'}]];if(sql.includes('FROM users u JOIN auth_sessions'))return [deny?[]:[{id:actor.userId,isOwner:owner?1:0,canCreate:1,canEditOthers:0}]];if(sql.startsWith('SELECT id FROM articles'))return [relatedMissing?[]:[{id:'target'}]];return [{affectedRows:1}]}};return {pool:{getConnection:async()=>conn},calls,get rolled(){return rolled}}}
test('article writer publishes owner, queues admin, isolates media and retains uncertain commits',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-create-'));const file=await sharp({create:{width:4,height:4,channels:3,background:'#ab23ff'}}).png().toBuffer();
 try{
  const owner=fake(),service=createArticleCreateService(owner.pool,Buffer.alloc(32),dir),result=await service.submit(actor,data(),file,[file]);assert.equal(result.status,'published');assert.ok(owner.calls.some(x=>x.sql.includes('published_revision_id=?')));assert.ok(!owner.calls.some(x=>x.sql.includes("working_status='pending'")));const revision=owner.calls.find(x=>x.sql.startsWith('INSERT INTO article_revisions'));assert.match(revision.args[4],/article-media:/);assert.doesNotMatch(revision.args[4],/upload:/);assert.equal((await readdir(dir)).length,2);
  const admin=fake({owner:false}),pending=await createArticleCreateService(admin.pool,Buffer.alloc(32),dir).submit(actor,data(false),file,[file]);assert.equal(pending.status,'pending');assert.ok(admin.calls.some(x=>x.sql.includes("working_status='pending'")));
  const before=(await readdir(dir)).length,deny=fake({deny:true});await assert.rejects(createArticleCreateService(deny.pool,Buffer.alloc(32),dir).submit(actor,data(),file,[file]),ArticleCreateError);assert.equal((await readdir(dir)).length,before);assert.equal(deny.rolled,1);
  const uncertain=fake({failCommit:true});await assert.rejects(createArticleCreateService(uncertain.pool,Buffer.alloc(32),dir).submit(actor,data(),file,[file]),ArticleCreateUncertain);assert.equal((await readdir(dir)).length,before+2);
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('drafts allow incomplete fields, use optimistic revision checks, and keep original on conflict',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-draft-'));let current=null;const calls=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args=[]){calls.push({sql,args});
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId,isOwner:0,canCreate:1,canEditOthers:0}]];
  if(sql.startsWith('SELECT author_id AS authorId'))return [current?[current]:[]];if(sql.startsWith('SELECT m.id,m.storage_key'))return [[]];return [{affectedRows:1}]
 }};
 try{const service=createArticleCreateService({getConnection:async()=>conn},Buffer.alloc(32),dir),draft={title:'',description:'',slug:'',tags:[],related:[],confirmation:'draft',content:{type:'doc',content:[{type:'heading',attrs:{level:1}}]}};
  const first=await service.submit(actor,draft,null,[],{draft:true});assert.equal(first.status,'draft');assert.equal((await readdir(dir)).length,0);
  const insert=calls.find(call=>call.sql.startsWith('INSERT INTO articles'));assert.equal(insert.args[2],null);assert.equal(insert.args[3],null);
  current={authorId:actor.userId,revisionId:first.revisionId,status:'draft',publishedId:null};
  const second=await service.submit(actor,{...draft,title:'Title'},null,[],{draft:true,id:first.id,revisionId:first.revisionId});assert.equal(second.id,first.id);assert.notEqual(second.revisionId,first.revisionId);
  current.revisionId=second.revisionId;
  await assert.rejects(service.submit(actor,draft,null,[],{draft:true,id:first.id,revisionId:first.revisionId}),error=>error instanceof ArticleCreateError&&error.code==='CONFLICT');
  current.authorId='33333333-3333-4333-8333-333333333333';await assert.rejects(service.submit(actor,draft,null,[],{draft:true,id:first.id,revisionId:second.revisionId}),error=>error.code==='CONFLICT');
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('saving a loaded draft reuses its byte-identical media without weakening revision ownership',async()=>{
 const {createArticleImageStorage}=await import('../dist/modules/cms/content/articles/services/article-image-storage.js');const dir=await mkdtemp(join(tmpdir(),'article-reuse-'));const image=await sharp({create:{width:4,height:4,channels:3,background:'#22ccff'}}).png().toBuffer();let current=null,prior=[];const calls=[];
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args=[]){calls.push({sql,args});
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId,isOwner:0,canCreate:1,canEditOthers:0}]];
  if(sql.startsWith('SELECT author_id AS authorId'))return [current?[current]:[]];
  if(sql.startsWith('SELECT m.id,m.storage_key'))return [prior];return [{affectedRows:1}]
 }};
 try{const service=createArticleCreateService({getConnection:async()=>conn},Buffer.alloc(32),dir),draft={title:'',description:'',slug:'',tags:[],related:[],confirmation:'draft',content:{type:'doc',content:[{type:'image',attrs:{src:'upload:0'}}]}};
  const first=await service.submit(actor,draft,image,[image],{draft:true}),inserted=calls.filter(call=>call.sql.startsWith('INSERT INTO article_media'));
  prior=inserted.map((item,index)=>({id:item.args[0],storageKey:item.args[3],isCover:index===0?1:0}));current={authorId:actor.userId,revisionId:first.revisionId,status:'draft',publishedId:null};
  const store=createArticleImageStorage(dir),cover=await store.read(prior[0].storageKey),body=await store.read(prior[1].storageKey),before=calls.length;
  await service.submit(actor,draft,cover,[body],{draft:true,id:first.id,revisionId:first.revisionId});
  assert.equal(calls.slice(before).filter(call=>call.sql.startsWith('INSERT INTO article_media')).length,0);assert.equal((await readdir(dir)).length,2);
  const revision=calls.slice(before).find(call=>call.sql.startsWith('INSERT INTO article_revisions'));assert.equal(revision.args[6],prior[0].id);assert.match(revision.args[4],new RegExp(prior[1].id));
 }finally{await rm(dir,{recursive:true,force:true})}
});
