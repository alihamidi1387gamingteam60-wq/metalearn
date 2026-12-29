import {test} from 'node:test';
import assert from 'node:assert/strict';
import {insertPodcastRevision,RelatedPodcastUnavailable} from '../dist/modules/cms/content/podcasts/repositories/podcast-create-repository.js';
import {createPodcastWriter} from '../dist/modules/cms/content/podcasts/services/podcast-create-service.js';
import {createPodcastSchema,storedPodcastMediaSchema} from '../dist/modules/cms/content/podcasts/validators/podcast-create-validators.js';

const actor={userId:'user',sessionId:'session'},a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',c='33333333-3333-4333-8333-333333333333';
const input={title:' پادکست ',description:'توضیح',tags:['#برنامه_نویسی','#پادکست'],related:[c],confirmation:'تایید نهایی'};
const media={audioKey:a,coverKey:b,audioFormat:'mp3',audioBytes:100,audioDurationMs:5400000};
function fixture({owner=false,admin=false,publicRelated=true,failInsert=false}={}) {
  const events=[];let active=true;
  const conn={async beginTransaction(){events.push(['begin'])},async commit(){events.push(['commit'])},async rollback(){events.push(['rollback'])},release(){events.push(['release'])},async execute(sql,args){
    events.push([sql,args]);
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [owner&&active?[{user_id:'user'}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u JOIN auth_sessions'))return [admin&&active?[{id:'user'}]:[]];
    if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [publicRelated?[{podcast_id:c}]:[]];
    if(sql.startsWith('SELECT id FROM podcast_tags'))return [[]];
    if(failInsert&&sql.startsWith('INSERT INTO podcast_revisions'))throw Error('injected failure');
    if(sql.startsWith('INSERT INTO'))return [{affectedRows:1}];
    throw Error(`Unexpected SQL ${sql}`);
  }};
  return {writer:createPodcastWriter({async getConnection(){return conn}}),events,revoke(){active=false}};
}
test('create validators reject invalid formats, duplicate or private metadata inputs',()=>{
  assert.equal(createPodcastSchema.validate(input).error,undefined);
  assert.equal(createPodcastSchema.validate({...input,title:'پ'.repeat(100)}).error,undefined);
  assert.ok(createPodcastSchema.validate({...input,title:'پ'.repeat(101)}).error);
  assert.equal(createPodcastSchema.validate({...input,title:'😀'.repeat(50)}).error,undefined);
  assert.ok(createPodcastSchema.validate({...input,title:'😀'.repeat(51)}).error);
  assert.equal(createPodcastSchema.validate({...input,related:[]}).error,undefined);
  assert.deepEqual(createPodcastSchema.validate({...input,tags:['missing-hash']}).value.tags,['#missing-hash']);
  assert.ok(createPodcastSchema.validate({...input,tags:['test','#test']}).error);
  assert.ok(createPodcastSchema.validate({...input,tags:['x'.repeat(80)]}).error);
  assert.equal(createPodcastSchema.validate({...input,tags:['x'.repeat(79)]}).value.tags[0].length,80);
  for(const bad of [{...input,title:'   '},{...input,description:'   '},{...input,description:''},{...input,tags:[]},{...input,tags:['#برنامه نویسی']},{...input,tags:['#برنامه\u00a0نویسی']},{...input,tags:['#برنامه\tنویسی']},{...input,tags:['#A','#a']},{...input,tags:['#\u0000']},{...input,related:[c,c.toUpperCase()]},{...input,related:[a,b,c,'44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555']},{...input,coverKey:a},{...input,confirmation:'yes'}])assert.ok(createPodcastSchema.validate(bad).error);
  for(const bad of [{...media,audioBytes:0},{...media,audioBytes:104857601},{...media,audioBytes:'5'},{...media,coverKey:a},{...media,audioFormat:'wav'},{...media,audioKey:'../bad'}])assert.ok(storedPodcastMediaSchema.validate(bad,{convert:false}).error);
});
test('owner publishes only their own valid revision and validates public related content',async()=>{
  const {writer,events}=fixture({owner:true});const result=await writer.create(actor,input,media);
  assert.equal(result.status,'published');assert.ok(events.some(([q])=>q.startsWith('INSERT INTO podcast_publications')));assert.ok(!events.some(([q])=>q.startsWith('INSERT INTO podcast_working_copies')));
  assert.ok(events.find(([q])=>q.startsWith('SELECT podcast_id FROM podcast_publications'))[0].includes('FOR UPDATE'));
  const podcast=events.find(([q])=>q.startsWith('INSERT INTO podcasts '));assert.equal(podcast[1][1],actor.userId);
  const revision=events.find(([q])=>q.startsWith('INSERT INTO podcast_revisions'));assert.equal(revision[1][2],'پادکست');assert.equal(revision[1][4],b);assert.equal(revision[1][5],a);assert.equal(revision[1][8],5400000);
  assert.equal(events.filter(([q])=>q.startsWith('INSERT INTO podcast_revision_tags')).length,2);assert.equal(events.filter(([q])=>q.startsWith('INSERT INTO podcast_related')).length,1);
  assert.deepEqual(events.slice(-2).map(([q])=>q),['commit','release']);
});
test('admin submission remains private and requires live independent permission and exact confirmation',async()=>{
  const f=fixture({admin:true});await assert.rejects(f.writer.create(actor,{...input,confirmation:'ارسال برای برسی'},media));const result=await f.writer.create(actor,{...input,confirmation:'ارسال برای بررسی'},media);
  assert.equal(result.status,'pending');assert.ok(f.events.some(([q])=>q.startsWith('INSERT INTO podcast_working_copies')&&q.includes('CURRENT_TIMESTAMP(3)')));assert.ok(!f.events.some(([q])=>q.startsWith('INSERT INTO podcast_publications')));
  const noGrant=fixture();await assert.rejects(noGrant.writer.create(actor,input,media),{code:'FORBIDDEN'});assert.ok(!noGrant.events.some(([q])=>q.startsWith('INSERT INTO')));
  const wrong=fixture({admin:true});await assert.rejects(wrong.writer.create(actor,input,media),{code:'CONFIRMATION'});assert.ok(wrong.events.some(([q])=>q==='rollback'));
  f.revoke();await assert.rejects(f.writer.create(actor,{...input,confirmation:'ارسال برای بررسی'},media),{code:'FORBIDDEN'});
});
test('invalid or unavailable related data and write failures cannot commit partial records',async()=>{
  const f=fixture({owner:true,publicRelated:false});await assert.rejects(f.writer.create(actor,input,media),{code:'RELATED_UNAVAILABLE'});assert.ok(!f.events.some(([q])=>q.startsWith('INSERT INTO')));assert.ok(f.events.some(([q])=>q==='rollback'));
  const g=fixture({owner:true,failInsert:true});await assert.rejects(g.writer.create(actor,input,media),/injected/);assert.ok(g.events.some(([q])=>q==='rollback'));assert.ok(!g.events.some(([q])=>q==='commit'));
  const bad=fixture({owner:true});await assert.rejects(bad.writer.create(actor,{...input,unknown:true},media),{code:'INVALID'});assert.equal(bad.events.length,0);
});


test('shared revision writer rejects self-related podcasts before writing and checks public links under lock',async()=>{
  const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',events=[];
  const conn={async execute(sql,args){events.push([sql,args]);if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [[{podcast_id:c}]];if(sql.startsWith('SELECT id FROM podcast_tags'))return [[]];return [{affectedRows:1}];}};
  await assert.rejects(insertPodcastRevision(conn,id,{...input,related:[id.toUpperCase()]},media),RelatedPodcastUnavailable);assert.equal(events.length,0);
  const revisionId=await insertPodcastRevision(conn,id,input,media);
  assert.match(revisionId,/^[0-9a-f-]{36}$/);assert.match(events[0][0],/FOR UPDATE/);
  assert.equal(events.find(([sql])=>sql.startsWith('INSERT INTO podcast_revisions'))[1][1],id);
  assert.ok(!events.some(([sql])=>sql.startsWith('INSERT INTO podcasts ')||sql.startsWith('INSERT INTO podcast_publications')||sql.startsWith('INSERT INTO podcast_working_copies')));
});
