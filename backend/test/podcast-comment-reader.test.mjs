import {test} from 'node:test';import assert from 'node:assert/strict';
import {createPodcastCommentReader} from '../dist/modules/comments/services/podcast-comment-reader.js';
const podcast='11111111-1111-4111-8111-111111111111',parent='22222222-2222-4222-8222-222222222222',grand='33333333-3333-4333-8333-333333333333';
test('public reader rejects a hidden or cyclic ancestor and never returns its children',async()=>{
 for(const cycle of [false,true]){let reads=0;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.startsWith('SELECT parent_id')){reads++;if(args[0]===parent)return [[{parentId:grand}]];return cycle?[[{parentId:parent}]]:[[]]}throw Error('private children must not be queried')}};const read=createPodcastCommentReader({async getConnection(){return conn}});await assert.rejects(read(podcast,parent,null),{code:'NOT_FOUND'});assert.equal(reads,2)}
});
test('public reply indicator considers approved children only on the same podcast',async()=>{
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.includes('FROM comments c JOIN users u')){assert.match(sql,/child\.parent_id=c\.id AND child\.podcast_id=c\.podcast_id AND child\.status='approved'/);return [[{id:parent,parentId:null,body:'text',createdAt:new Date(),authorName:'User',avatarId:null,hasPhoto:1,photoKey:'must-not-leak',highlighted:0,pinned:1,hasReplies:1}]]}throw Error(sql)}};
 const result=await createPodcastCommentReader({async getConnection(){return conn}})(podcast,null,null);assert.equal(result.items[0].hasReplies,true);assert.equal(result.items[0].pinned,true);assert.equal(result.items[0].hasPhoto,true);assert.equal('photoKey' in result.items[0],false);
});

test('public comment photo lookup rejects hidden comments and hidden ancestors without exposing keys',async()=>{
 const {publicCommentPhotoKey}=await import('../dist/modules/comments/services/podcast-comment-reader.js');
 for(const mode of ['visible','hidden-comment','hidden-parent','unpublished','no-photo']){
  const seen=[];const conn={async beginTransaction(){},async commit(){seen.push('commit')},async rollback(){seen.push('rollback')},release(){},async execute(sql){
   if(sql.includes('FROM podcasts p JOIN'))return [mode==='unpublished'?[]:[{authorId:'x'}]];
   if(sql.includes('u.avatar_photo_key AS photoKey'))return [mode==='hidden-comment'?[]:[{parentId:grand,photoKey:mode==='no-photo'?null:'private-key'}]];
   if(sql.startsWith('SELECT parent_id'))return [mode==='hidden-parent'?[]:[{parentId:null}]];throw Error(sql);
  }};const pool={async getConnection(){return conn}};
  if(['hidden-comment','hidden-parent','unpublished'].includes(mode)){await assert.rejects(publicCommentPhotoKey(pool,podcast,parent),{code:'NOT_FOUND'});assert.ok(seen.includes('rollback'))}
  else assert.equal(await publicCommentPhotoKey(pool,podcast,parent),mode==='no-photo'?null:'private-key');
 }
});


test('root pages stay newest first while reply pages use chronological keyset order',async()=>{
 const seen=[];const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];
  if(sql.startsWith('SELECT parent_id'))return [[{parentId:null}]];
  if(sql.startsWith('SELECT DATE_FORMAT'))return [[{created:'2026-01-01 00:00:00.000000'}]];
  if(sql.includes('FROM comments c JOIN users u')){seen.push({sql,args});return [[]]}throw Error(sql);
 }};const read=createPodcastCommentReader({async getConnection(){return conn}});
 await read(podcast,null,grand);await read(podcast,parent,grand);
 assert.match(seen[0].sql,/c.created_at<\? OR \(c.created_at=\? AND c.id<\?\)/);assert.match(seen[0].sql,/ORDER BY \(pin.comment_id IS NOT NULL\) DESC,c.created_at DESC,c.id DESC/);
 assert.match(seen[1].sql,/c.created_at>\? OR \(c.created_at=\? AND c.id>\?\)/);assert.match(seen[1].sql,/ORDER BY c.created_at ASC,c.id ASC/);
 assert.equal(seen[1].args.at(-1),grand);
});


test('root cursor retains pinned group as part of the keyset',async()=>{
 let queryArgs;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
  if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];
  if(sql.startsWith('SELECT DATE_FORMAT'))return [[{created:'2026-01-01 00:00:00.000000',pinned:1}]];
  if(sql.includes('FROM comments c JOIN users u')){queryArgs=args;return [[]]}throw Error(sql);
 }};await createPodcastCommentReader({async getConnection(){return conn}})(podcast,null,grand);assert.deepEqual(queryArgs,[podcast,null,'2026-01-01 00:00:00.000000',1,1,'2026-01-01 00:00:00.000000','2026-01-01 00:00:00.000000',grand]);
});
