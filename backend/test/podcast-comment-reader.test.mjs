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


test('missing optional pin table falls back safely for roots and preserves cursor and reply ordering',async()=>{
 for(const cursor of [null,grand]){const seen=[];const conn={async beginTransaction(){},async commit(){seen.push('commit')},async rollback(){seen.push('rollback')},release(){},async execute(sql,args){seen.push([sql,args]);if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.includes('podcast_comment_pins'))throw Object.assign(new Error("Table 'metalearn.podcast_comment_pins' doesn't exist"),{code:'ER_NO_SUCH_TABLE'});if(sql.startsWith('SELECT DATE_FORMAT'))return [[{created:'2026-01-01 00:00:00.000000',pinned:0}]];if(sql.includes('FROM comments c JOIN users u'))return [[{id:parent,parentId:null,body:'comment',authorName:'User',pinned:0}]];throw Error(sql)}};
  const result=await createPodcastCommentReader({async getConnection(){return conn}})(podcast,null,cursor);assert.equal(result.items[0].pinned,false);assert.equal(result.items[0].body,'comment');assert.ok(seen.includes('commit'));const legacy=seen.filter(x=>Array.isArray(x)&&x[0].includes('FROM comments c JOIN users u')).at(-1)[0];assert.doesNotMatch(legacy,/podcast_comment_pins/);assert.match(legacy,/ORDER BY c.created_at DESC,c.id DESC/);
 }
 const calls=[];const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){calls.push(sql);if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.startsWith('SELECT parent_id'))return [[{parentId:null}]];if(sql.includes('FROM comments c JOIN users u'))return [[]];throw Error(sql)}};await createPodcastCommentReader({async getConnection(){return conn}})(podcast,parent,null);assert.ok(calls.every(sql=>!sql.includes('podcast_comment_pins')));assert.match(calls.at(-1),/ORDER BY c.created_at ASC,c.id ASC/);
});

test('missing unrelated tables and other SQL failures are not masked by pin fallback',async()=>{
 for(const failure of [Object.assign(new Error("Table 'metalearn.users' doesn't exist"),{code:'ER_NO_SUCH_TABLE'}),Object.assign(new Error('connection down'),{code:'ECONNRESET'}),Object.assign(new Error('unknown table'),{code:'ER_NO_SUCH_TABLE'})]){let queries=0,rolled=false;const conn={async beginTransaction(){},async commit(){},async rollback(){rolled=true},release(){},async execute(sql){if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];queries++;throw failure}};await assert.rejects(createPodcastCommentReader({async getConnection(){return conn}})(podcast,null,null),failure);assert.equal(queries,1);assert.equal(rolled,true)}
});

test('public root and reply badges derive active owner and admin roles from server-side identity only',async()=>{
 const cases=[['owner','owner'],['admin','admin'],[null,null],['unexpected',null]];
 for(const [dbRole,expected] of cases)for(const root of [false,true]){let checked=false;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){
  if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];
  if(sql.startsWith('SELECT parent_id'))return [[{parentId:null}]];
  if(sql.includes('FROM comments c JOIN users u')){checked=true;assert.match(sql,/CASE WHEN u\.account_status<>'active' THEN NULL/);assert.doesNotMatch(sql,/CASE WHEN c\.parent_id IS NULL/);assert.match(sql,/platform_owner po WHERE po\.singleton=1 AND po\.user_id=c\.author_id/);assert.match(sql,/user_role_assignments ar WHERE ar\.user_id=c\.author_id AND ar\.role_id='admin'/);assert.ok(sql.indexOf("THEN 'owner'")<sql.indexOf("THEN 'admin'"));return [[{id:grand,parentId:root?null:parent,body:'reply',authorName:'A',authorRole:dbRole,highlighted:1}]]}throw Error(sql)}};
  const page=await createPodcastCommentReader({async getConnection(){return conn}})(podcast,root?null:parent,null);assert.equal(checked,true);assert.equal(page.items[0].authorRole,expected);assert.equal(page.items[0].highlighted,true);assert.equal('authorId' in page.items[0],false);
 }
});
