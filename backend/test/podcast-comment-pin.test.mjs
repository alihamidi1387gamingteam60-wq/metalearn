import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPodcastCommentPin} from '../dist/modules/comments/services/podcast-comment-pin.js';
const podcast='11111111-1111-4111-8111-111111111111',comment='22222222-2222-4222-8222-222222222222',actor={userId:'recorder',sessionId:'session'};
function setup({author='recorder',active=true,parentId=null,status='approved',published=true}={}){
 const commands=[];const conn={async beginTransaction(){commands.push('begin')},async commit(){commands.push('commit')},async rollback(){commands.push('rollback')},release(){commands.push('release')},async execute(sql,args){
  commands.push([sql,args]);if(sql.includes('FROM users u JOIN auth_sessions'))return [active?[{id:'recorder'}]:[]];
  if(sql.includes('FROM podcasts p JOIN'))return [published?[{authorId:author}]:[]];
  if(sql.startsWith('SELECT comment_id FROM podcast_comment_pins'))return [[]];
  if(sql.startsWith('SELECT id,parent_id'))return [[{id:comment,parentId,status}]];
  if(sql.startsWith('INSERT INTO podcast_comment_pins')||sql.startsWith('DELETE FROM podcast_comment_pins'))return [{affectedRows:1}];throw Error(sql);
 }};return {commands,run:createPodcastCommentPin({async getConnection(){return conn}})};
}
test('only the active recorder can pin or unpin a published root, with one pin per podcast',async()=>{
 for(const pinned of [true,false]){const f=setup();await f.run(actor,podcast,{commentId:comment,pinned});const write=f.commands.find(x=>Array.isArray(x)&&x[0].startsWith(pinned?'INSERT INTO podcast_comment_pins':'DELETE FROM podcast_comment_pins'));assert.ok(write);assert.deepEqual(write[1],[podcast,comment]);if(pinned)assert.match(write[0],/ON DUPLICATE KEY UPDATE/);assert.ok(f.commands.includes('commit'))}
 const f=setup();assert.deepEqual(await f.run(actor,podcast),{canPin:true});assert.ok(!f.commands.some(x=>Array.isArray(x)&&x[0].startsWith('INSERT INTO podcast_comment_pins')));
});
test('pin authorization fails closed for another user, invalid session, unpublished podcast, pending or reply',async()=>{
 for(const [options,code] of [[{author:'other'},'FORBIDDEN'],[{active:false},'UNAUTHORIZED'],[{published:false},'NOT_FOUND'],[{parentId:comment},'CONFLICT'],[{status:'pending'},'CONFLICT']]){const f=setup(options);await assert.rejects(f.run(actor,podcast,{commentId:comment,pinned:true}),{code});assert.ok(f.commands.includes('rollback'));assert.ok(!f.commands.some(x=>Array.isArray(x)&&x[0].startsWith('INSERT INTO podcast_comment_pins')))}
});


test('missing optional table disables pin access and gives a controlled mutation error',async()=>{
 let installed=false;const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql){if(sql.includes('FROM users u JOIN auth_sessions'))return [[{id:'recorder'}]];if(sql.includes('FROM podcasts p JOIN'))return [[{authorId:'recorder'}]];if(sql.startsWith('SELECT id,parent_id'))return [[{id:comment,parentId:null,status:'approved'}]];if(sql.includes('podcast_comment_pins')){if(!installed)throw Object.assign(new Error("Table 'metalearn.podcast_comment_pins' doesn't exist"),{code:'ER_NO_SUCH_TABLE'});return [[]]}throw Error(sql)}};const run=createPodcastCommentPin({async getConnection(){return conn}});
 assert.deepEqual(await run(actor,podcast),{canPin:false});await assert.rejects(run(actor,podcast,{commentId:comment,pinned:true}),{code:'UNAVAILABLE'});installed=true;assert.deepEqual(await run(actor,podcast),{canPin:true});
});
