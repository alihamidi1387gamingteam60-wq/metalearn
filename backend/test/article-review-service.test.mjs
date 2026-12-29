import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {createArticleImageStorage} from '../dist/modules/cms/content/articles/services/article-image-storage.js';
import {createArticleReviewService,ArticleReviewError} from '../dist/modules/cms/content/articles/services/article-review-service.js';
const ids={reviewer:'11111111-1111-4111-8111-111111111111',author:'22222222-2222-4222-8222-222222222222',article:'33333333-3333-4333-8333-333333333333',revision:'44444444-4444-4444-8444-444444444444',cover:'55555555-5555-4555-8555-555555555555',image:'66666666-6666-4666-8666-666666666666'};
const actor={userId:ids.reviewer,sessionId:'77777777-7777-4777-8777-777777777777'};
function setup(media,options={}){
 const row={id:ids.article,slug:'article',authorId:options.own?ids.reviewer:ids.author,submitterId:options.submittedByReviewer?ids.reviewer:ids.author,revisionId:ids.revision,status:'pending',title:'Title',description:'Description',authorName:'Author',coverId:ids.cover,tagsJson:'[]',contentJson:JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Text'}]},{type:'image',attrs:{src:`article-media:${ids.image}`}}]})};let rollbacks=0;const writes=[];
 const conn={async beginTransaction(){},async commit(){if(options.commitFails)throw Error('lost')},async rollback(){rollbacks++},release(){},async execute(sql,args){
  if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [options.forbidden?[]:[{id:ids.reviewer}]];
  if(sql.includes('FROM articles a JOIN article_revisions'))return [[row]];
  if(sql.startsWith('SELECT related_article_id')||sql.startsWith('SELECT ar.related_article_id'))return [[]];
  if(sql.includes('SELECT m.id,m.storage_key'))return [media];
  if(sql.startsWith('UPDATE articles')){writes.push({sql,args});return [{affectedRows:1}]}
  throw Error(`Unexpected SQL: ${sql}`);
 }};return {pool:{getConnection:async()=>conn},row,writes,get rollbacks(){return rollbacks}};
}
test('review requires another author and a current revision and validates media before publication',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-review-'));
 try{const image=await sharp({create:{width:4,height:4,channels:3,background:'#555'}}).png().toBuffer(),storage=createArticleImageStorage(dir),cover=await storage.save(image),body=await storage.save(image),media=[{id:ids.cover,storageKey:cover.key},{id:ids.image,storageKey:body.key}];
  const env=setup(media),service=createArticleReviewService(env.pool,dir),detail=await service.detail(actor,ids.article);assert.equal(detail.revisionId,ids.revision);assert.equal(detail.content.content[1].attrs.src,`article-media:${ids.image}`);
  await assert.rejects(service.decide(actor,ids.article,'88888888-8888-4888-8888-888888888888','approve',''),error=>error instanceof ArticleReviewError&&error.code==='CONFLICT');assert.equal(env.writes.length,0);
  assert.deepEqual(await service.decide(actor,ids.article,ids.revision,'approve',''),{status:'published'});assert.match(env.writes[0].sql,/published_revision_id/);
  const legacy=setup(media);legacy.row.tagsJson=JSON.stringify(['tag','#tag','#']);assert.deepEqual((await createArticleReviewService(legacy.pool,dir).detail(actor,ids.article)).tags,['tag','#tag','#']);
  const own=setup(media,{own:true});await assert.rejects(createArticleReviewService(own.pool,dir).detail(actor,ids.article),error=>error.code==='FORBIDDEN');
  const selfSubmitted=setup(media,{submittedByReviewer:true});await assert.rejects(createArticleReviewService(selfSubmitted.pool,dir).decide(actor,ids.article,ids.revision,'approve',''),error=>error.code==='FORBIDDEN');
  const revoked=setup(media,{forbidden:true});await assert.rejects(createArticleReviewService(revoked.pool,dir).decide(actor,ids.article,ids.revision,'approve',''),error=>error.code==='FORBIDDEN');assert.equal(revoked.writes.length,0);
  const missing=setup([media[0]]);await assert.rejects(createArticleReviewService(missing.pool,dir).decide(actor,ids.article,ids.revision,'approve',''),error=>error.code==='MEDIA_UNAVAILABLE');assert.equal(missing.writes.length,0);
  const reject=setup(media);await createArticleReviewService(reject.pool,dir).decide(actor,ids.article,ids.revision,'reject',' Needs work ');assert.match(reject.writes[0].sql,/changes_requested/);assert.equal(reject.writes[0].args[0],'Needs work');
  const uncertain=setup(media,{commitFails:true});await assert.rejects(createArticleReviewService(uncertain.pool,dir).decide(actor,ids.article,ids.revision,'reject','Reason'),error=>error.code==='OUTCOME_UNCERTAIN');
 }finally{await rm(dir,{recursive:true,force:true})}
});
