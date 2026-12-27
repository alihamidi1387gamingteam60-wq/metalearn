import {test} from 'node:test';import assert from 'node:assert/strict';
import {createPodcastCommentReader} from '../dist/modules/comments/services/podcast-comment-reader.js';
const podcast='11111111-1111-4111-8111-111111111111',parent='22222222-2222-4222-8222-222222222222',grand='33333333-3333-4333-8333-333333333333';
test('public reader rejects a hidden or cyclic ancestor and never returns its children',async()=>{
 for(const cycle of [false,true]){let reads=0;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.startsWith('SELECT parent_id')){reads++;if(args[0]===parent)return [[{parentId:grand}]];return cycle?[[{parentId:parent}]]:[[]]}throw Error('private children must not be queried')}};const read=createPodcastCommentReader({async getConnection(){return conn}});await assert.rejects(read(podcast,parent,null),{code:'NOT_FOUND'});assert.equal(reads,2)}
});
test('public reply indicator considers approved children only on the same podcast',async()=>{
 const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'x'}]];if(sql.includes('FROM comments c JOIN users u')){assert.match(sql,/child\.parent_id=c\.id AND child\.podcast_id=c\.podcast_id AND child\.status='approved'/);return [[{id:parent,parentId:null,body:'text',createdAt:new Date(),authorName:'User',avatarId:null,highlighted:0,hasReplies:1}]]}throw Error(sql)}};
 const result=await createPodcastCommentReader({async getConnection(){return conn}})(podcast,null,null);assert.equal(result.items[0].hasReplies,true);
});
