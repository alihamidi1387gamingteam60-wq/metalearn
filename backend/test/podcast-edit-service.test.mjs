import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPodcastEditor} from '../dist/modules/cms/content/podcasts/services/podcast-edit-service.js';
const podcast='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',revision='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',audio='cccccccc-cccc-4ccc-8ccc-cccccccccccc',cover='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const actor={userId:'author',sessionId:'session'};
const input={title:'Title',description:'Description',tags:['#tag'],related:[],confirmation:'ارسال برای بررسی'};
function fixture({owner=false,author='author',otherGrant=false,pending=false,active=true,uncertain=false}={}){
 const events=[];const conn={async beginTransaction(){events.push(['begin'])},async commit(){events.push(['commit']);if(uncertain)throw Error('uncertain')},async rollback(){events.push(['rollback'])},release(){events.push(['release'])},async execute(sql,args){events.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id,'))return [active?[{isOwner:Number(owner),isAdmin:1,canEditOthers:Number(otherGrant)}]:[]];
  if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:author,revisionId:revision,audioKey:audio,audioFormat:'mp3',audioBytes:12,audioDurationMs:5400000,coverKey:cover}]];
  if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_working_copies'))return [pending?[{revisionId:'pending'}]:[]];
  if(sql.startsWith('SELECT id FROM podcast_tags')||sql.startsWith('SELECT tag_id AS id')||sql.startsWith('SELECT t.name')||sql.startsWith('SELECT p.id,r.title'))return [[]];
  if(sql.startsWith('INSERT')||sql.startsWith('UPDATE')||sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql);
 }};return {events,pool:{async getConnection(){return conn},async execute(sql,args){events.push([sql,args]);return [[{id:'referenced'}]]}}};
}
test('author or independently granted admin may submit an edit but never publish directly',async()=>{
 for(const opts of [{},{author:'someone-else',otherGrant:true}]){const f=fixture(opts),result=await createPodcastEditor(f.pool,undefined,async()=>true).submit(actor,podcast,revision,input);assert.equal(result.status,'pending');assert.ok(f.events.some(([sql,args])=>sql.startsWith('INSERT INTO podcast_working_copies')&&sql.includes('CURRENT_TIMESTAMP(3)')&&args[2]===actor.userId));assert.ok(!f.events.some(([sql])=>sql.startsWith('UPDATE podcast_publications')));}
 for(const opts of [{author:'someone-else'},{active:false}]){const f=fixture(opts);await assert.rejects(createPodcastEditor(f.pool,undefined,async()=>true).submit(actor,podcast,revision,input),{code:'FORBIDDEN'});assert.ok(!f.events.some(([sql])=>sql.startsWith('INSERT')));}
});
test('pending or stale revision and incorrect confirmation fail before inserting',async()=>{
 for(const [opts,version,data,code] of [[{pending:true},revision,input,'CONFLICT'],[{},podcast,input,'CONFLICT'],[{},revision,{...input,confirmation:'تایید نهایی'},'CONFIRMATION']]){const f=fixture(opts);await assert.rejects(createPodcastEditor(f.pool,undefined,async()=>true).submit(actor,podcast,version,data),{code});assert.ok(f.events.some(([sql])=>sql==='rollback'));assert.ok(!f.events.some(([sql])=>sql.startsWith('INSERT')));}
});
test('owner publishes atomically, journals old media and keeps referenced files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'edit-owner-'));try{for(const author of ['author','another']){const f=fixture({owner:true,author});const result=await createPodcastEditor(f.pool,dir,async()=>true).submit(actor,podcast,revision,{...input,confirmation:'تایید نهایی'});assert.deepEqual(result,{status:'published',cleanupComplete:true});assert.ok(f.events.some(([sql])=>sql.startsWith('UPDATE podcast_publications')));assert.ok(f.events.some(([sql])=>sql.startsWith('DELETE FROM podcast_revisions')));assert.ok(!f.events.some(([sql])=>sql.startsWith('INSERT INTO podcast_working_copies')));assert.equal((await readdir(join(dir,'deletion-journal'))).length,0);assert.ok(f.events.findIndex(([sql])=>sql==='commit')<f.events.findIndex(([sql])=>sql.startsWith('SELECT id FROM podcast_revisions WHERE')));}
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('uncertain commit never cleans old media and leaves the journal',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'edit-uncertain-'));try{const f=fixture({owner:true,uncertain:true});await assert.rejects(createPodcastEditor(f.pool,dir,async()=>true).submit(actor,podcast,revision,{...input,confirmation:'تایید نهایی'}));assert.equal((await readdir(join(dir,'deletion-journal'))).length,1);assert.ok(!f.events.some(([sql])=>sql.startsWith('SELECT id FROM podcast_revisions WHERE')));
 }finally{await rm(dir,{recursive:true,force:true})}
});


test('edit detail revalidates access and exposes no storage keys',async()=>{
 const f=fixture({pending:true});const value=await createPodcastEditor(f.pool,undefined,async()=>true).detail(actor,podcast);assert.equal(value.hasPending,true);assert.equal(value.revisionId,revision);assert.equal('audioKey' in value,false);assert.equal('coverKey' in value,false);
 const denied=fixture({author:'other'});await assert.rejects(createPodcastEditor(denied.pool).detail(actor,podcast),{code:'FORBIDDEN'});
});


test('edit retains existing duration unless audio is replaced',async()=>{
 let f=fixture();await createPodcastEditor(f.pool,undefined,async()=>true).submit(actor,podcast,revision,input);assert.equal(f.events.find(([sql])=>sql.startsWith('INSERT INTO podcast_revisions'))[1][8],5400000);
 f=fixture();await createPodcastEditor(f.pool,undefined,async()=>true).submit(actor,podcast,revision,input,{audio:{audioKey:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',audioFormat:'mp3',audioBytes:30,audioDurationMs:7200000}});assert.equal(f.events.find(([sql])=>sql.startsWith('INSERT INTO podcast_revisions'))[1][8],7200000);
});

test('reviewer publishes a revised pending podcast only with current authorization and revision',async()=>{
 let allowed=true,author='another',submitter='sender',status='pending',current=revision,uncertain=false,commits=0,published=null;const calls=[];const dir=await mkdtemp(join(tmpdir(),'review-podcast-'));
 const conn={async beginTransaction(){},async commit(){commits++;if(uncertain)throw Error('lost')},async rollback(){},release(){},async execute(sql,args){calls.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT u.id FROM users'))return [allowed?[{id:actor.userId}]:[]];
  if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:author,submitterId:submitter,status,revisionId:current,audioKey:audio,audioFormat:'mp3',audioBytes:12,audioDurationMs:1000,coverKey:cover}]];
  if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_publications'))return [published?[{revisionId:published}]:[]];
  if(sql.startsWith('SELECT audio_key AS audioKey'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]];
  if(sql.startsWith('SELECT tag_id AS id')||sql.startsWith('SELECT id FROM podcast_tags'))return [[]];
  if(sql.startsWith('INSERT INTO podcast_publications'))published=args[1];
  if(sql.startsWith('INSERT')||sql.startsWith('UPDATE')||sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql);
 }};const svc=createPodcastEditor({getConnection:async()=>conn,execute:async()=>[[{id:'referenced'}]]},dir,async()=>true),data={...input,confirmation:'تایید نهایی'};
 allowed=false;await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),{code:'FORBIDDEN'});allowed=true;
 author=actor.userId;await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),{code:'FORBIDDEN'});author='another';
 submitter=actor.userId;await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),{code:'FORBIDDEN'});submitter='sender';
 status='draft';await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),{code:'CONFLICT'});status='pending';
 current=podcast;await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),{code:'CONFLICT'});current=revision;
 const start=calls.length,result=await svc.submit(actor,podcast,revision,data,{},true),writes=calls.slice(start);assert.deepEqual(result,{status:'published',cleanupComplete:true});assert.equal(commits,1);
 assert.ok(writes.some(([sql])=>sql.startsWith('INSERT INTO podcast_publications')));assert.ok(writes.some(([sql,args])=>sql.startsWith('DELETE FROM podcast_working_copies')&&args[1]===revision));
 assert.ok(writes.some(([sql,args])=>sql.startsWith('DELETE FROM podcast_revisions')&&args[0]===revision));
 published=null;uncertain=true;await assert.rejects(svc.submit(actor,podcast,revision,data,{},true),e=>e.constructor.name==='PodcastCommitUncertain');assert.equal((await readdir(join(dir,'deletion-journal'))).length,1);await rm(dir,{recursive:true,force:true});
});
