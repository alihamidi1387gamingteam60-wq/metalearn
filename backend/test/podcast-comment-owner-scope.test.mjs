import {test} from 'node:test';import assert from 'node:assert/strict';
import {createPodcastCommentModeration} from '../dist/modules/comments/services/podcast-comment-moderation.js';
import {createPodcastCommentQueue,createPodcastCommentQueueCount} from '../dist/modules/comments/services/podcast-comment-queue.js';
import {createPodcastCommentDetail} from '../dist/modules/comments/services/podcast-comment-detail.js';
const actor={userId:'11111111-1111-4111-8111-111111111111',sessionId:'22222222-2222-4222-8222-222222222222'},podcast='33333333-3333-4333-8333-333333333333',comment='44444444-4444-4444-8444-444444444444';
function fixture({scope='own',author=actor.userId,commentAuthor='other',status='pending',parent=null,failInsert=false}={}){
 const log=[];let state={status,replies:[]},draft;const conn={async beginTransaction(){draft=structuredClone(state)},async commit(){state=draft;log.push('commit')},async rollback(){log.push('rollback')},release(){},async execute(sql,args){log.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id FROM platform_owner'))return [[{id:'owner'}]];
  if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId}]];
  if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id'))return [scope==='all'?[{}]:[]];
  if(sql.startsWith('SELECT 1 FROM user_role_assignments'))return [scope==='own'?[{}]:[]];
  if(sql.startsWith('SELECT id,author_id AS authorId FROM podcasts'))return [[{id:podcast,authorId:author}]];
  if(sql.startsWith('SELECT id,parent_id AS parentId,author_id AS authorId,status'))return [[{id:comment,authorId:commentAuthor,parentId:parent,status:draft.status}]];
  if(sql.startsWith('SELECT parent_id AS parentId,status'))return [[{parentId:null,status:'approved'}]];
  if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [[{podcast_id:podcast}]];
  if(sql.startsWith('UPDATE comments')){draft.status='approved';return [{affectedRows:1}]}
  if(sql.startsWith('INSERT INTO comments')){if(failInsert)throw Error('insert failed');draft.replies.push(args);return [{affectedRows:1}]}
  if(sql.includes('SELECT COUNT(*) AS total FROM comments')){assert.match(sql,/p.author_id=\?/);assert.deepEqual(args,[scope==='own'?1:0,actor.userId]);return [[{total:1}]]}
  if(sql.includes('FROM comments c JOIN users u')){assert.match(sql,/p.author_id=\?/);const at=sql.includes('LEFT JOIN comments parent')?1:1;assert.equal(args[at],scope==='own'?1:0);assert.equal(args[at+1],actor.userId);return [[{id:comment,podcastId:podcast,body:'text',authorName:'User',status:'pending',parentId:null,createdAt:'date'}]]}
  throw Error(sql)
 }};return {pool:{async getConnection(){return conn}},log,get state(){return state}};
}
test('creator list, count and detail bind scope to the authenticated podcast author',async()=>{
 for(const scope of ['own','all']){const f=fixture({scope});assert.equal((await createPodcastCommentQueue(f.pool)(actor,null,'pending')).items.length,1);assert.equal((await createPodcastCommentQueueCount(f.pool)(actor)).count,1);assert.equal((await createPodcastCommentDetail(f.pool)(actor,comment)).id,comment)}
});
test('creator cannot moderate another podcast even if the comment identifier is known',async()=>{
 for(const action of ['approve','reject','edit','delete','reply']){const f=fixture({author:'someone else'});await assert.rejects(createPodcastCommentModeration(f.pool)(actor,podcast,comment,action,'reply'),{code:'FORBIDDEN'});assert.ok(f.log.includes('rollback'));assert.ok(!f.log.some(x=>Array.isArray(x)&&/^(UPDATE|DELETE|INSERT) comments/.test(x[0])))}
});
test('reply approves and publishes together with real actor and pending comment as parent',async()=>{
 for(const scope of ['own','all']){const f=fixture({scope,parent:'55555555-5555-4555-8555-555555555555'});await createPodcastCommentModeration(f.pool)(actor,podcast,comment,'reply','  thanks  ');assert.equal(f.state.status,'approved');assert.equal(f.state.replies.length,1);assert.deepEqual(f.state.replies[0].slice(1),[podcast,comment,actor.userId,'thanks']);assert.ok(f.log.includes('commit'))}
});
test('reply rollback, self-approval and stale status preserve comment state',async()=>{
 for(const options of [{failInsert:true},{commentAuthor:actor.userId},{status:'approved'}]){const f=fixture(options);await assert.rejects(createPodcastCommentModeration(f.pool)(actor,podcast,comment,'reply','thanks'));assert.ok(f.log.includes('rollback'));assert.equal(f.state.replies.length,0);assert.equal(f.state.status,options.status??'pending')}
});

test('reviewer can request a restricted own-content list without widening access',async()=>{const f=fixture({scope:'all'});const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){if(sql.startsWith('SELECT user_id'))return [[{id:'owner'}]];if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:actor.userId}]];if(sql.includes('FROM platform_owner WHERE singleton=1 AND user_id'))return [[{}]];if(sql.includes('COUNT(*)')){assert.deepEqual(args,[1,actor.userId]);return [[{total:0}]]}if(sql.includes('FROM comments c JOIN users u')){assert.deepEqual(args.slice(0,3),['approved',1,actor.userId]);return [[]]}throw Error(sql)}};await createPodcastCommentQueue({async getConnection(){return conn}})(actor,null,'approved',true)});
