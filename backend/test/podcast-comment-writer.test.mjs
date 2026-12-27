import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPodcastCommentWriter} from '../dist/modules/comments/services/podcast-comment-writer.js';
const actor={userId:'11111111-1111-4111-8111-111111111111',sessionId:'22222222-2222-4222-8222-222222222222'},podcast='33333333-3333-4333-8333-333333333333',parent='44444444-4444-4444-8444-444444444444';
function fixture({validSession=true,published=true,recorder=false,parentExists=true,parentParent=null,failCommit=false}={}){
 const calls=[],conn={async beginTransaction(){calls.push('begin')},async commit(){calls.push('commit');if(failCommit)throw Error('lost')},async rollback(){calls.push('rollback')},release(){calls.push('release')},async execute(sql,args){calls.push([sql,args]);if(sql.includes('FROM users u JOIN auth_sessions'))return [validSession?[{id:actor.userId}]:[]];if(sql.includes('FROM podcasts p'))return [published?[{authorId:recorder?actor.userId:'other'}]:[]];if(sql.includes('SELECT id,parent_id AS parentId FROM comments'))return [parentExists?[{id:parent,parentId:parentParent}]:[]];if(sql.startsWith('INSERT INTO comments'))return [{affectedRows:1}];throw Error(sql)}};
 return {calls,write:createPodcastCommentWriter({async getConnection(){return conn}})};
}
test('session and published podcast are locked; recorder is derived on server and other authors remain pending',async()=>{
 for(const recorder of [false,true]){const {calls,write}=fixture({recorder}),result=await write(actor,podcast,{body:'  متن دیدگاه  ',parentId:parent});assert.equal(result.status,recorder?'approved':'pending');const insert=calls.find(x=>Array.isArray(x)&&x[0].startsWith('INSERT'));assert.deepEqual(insert[1].slice(1),[podcast,parent,actor.userId,'متن دیدگاه',result.status]);assert.match(calls.find(x=>Array.isArray(x)&&x[0].includes('FROM users u'))[0],/FOR UPDATE/);assert.match(calls.find(x=>Array.isArray(x)&&x[0].includes('FROM podcasts p'))[0],/JOIN podcast_publications/);assert.match(calls.find(x=>Array.isArray(x)&&x[0].includes('SELECT id,parent_id AS parentId FROM comments'))[0],/status='approved'/);assert.ok(calls.indexOf('commit')<calls.indexOf('release'))}
});
test('rejects forged fields, empty bodies, revoked sessions, unpublished targets and unavailable replies',async()=>{
 const invalidTarget=fixture();await assert.rejects(invalidTarget.write(actor,'bad',{body:'text'}),{code:'INVALID'});assert.deepEqual(invalidTarget.calls,[]);
 for(const input of [{body:' '},{body:'x',status:'approved'},{body:'x',authorId:actor.userId},{body:'x',parentId:'bad'},{body:'x'.repeat(1001)}]){const f=fixture();await assert.rejects(f.write(actor,podcast,input),{code:'INVALID'});assert.deepEqual(f.calls,[])}
 for(const [opts,code] of [[{validSession:false},'UNAUTHORIZED'],[{published:false},'NOT_FOUND'],[{parentExists:false},'PARENT_UNAVAILABLE']]){const f=fixture(opts);await assert.rejects(f.write(actor,podcast,{body:'text',parentId:parent}),{code});assert.ok(f.calls.includes('rollback'));assert.ok(!f.calls.some(x=>Array.isArray(x)&&x[0].startsWith('INSERT')))}
});
test('unknown commit result is reported as uncertain and never retried',async()=>{const f=fixture({failCommit:true});await assert.rejects(f.write(actor,podcast,{body:'text'}),{code:'UNCERTAIN'});assert.equal(f.calls.filter(x=>Array.isArray(x)&&x[0].startsWith('INSERT')).length,1);assert.ok(!f.calls.includes('rollback'));});

test('only approved top-level comments accept new replies',async()=>{const f=fixture({parentParent:'55555555-5555-4555-8555-555555555555'});await assert.rejects(f.write(actor,podcast,{body:'nested reply',parentId:parent}),{code:'PARENT_UNAVAILABLE'});assert.ok(f.calls.includes('rollback'));assert.ok(!f.calls.some(x=>Array.isArray(x)&&x[0].startsWith('INSERT')))});
