import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {createPodcastUploadService} from '../dist/modules/cms/content/podcasts/services/podcast-upload-service.js';
const actor={userId:'user',sessionId:'session'},audio=join(dirname(fileURLToPath(import.meta.url)),'fixtures/podcast-audio/valid.mp3');
const metadata={title:'اولین پادکست',description:'توضیح',tags:['#تست'],related:[],confirmation:'تایید نهایی'};
function poolFixture() {
  let owner=true,active=true,related=true,commitFail=false;const sqls=[],inserted=[];
  const conn={async beginTransaction(){},async rollback(){},async commit(){if(commitFail)throw Error('connection lost during commit')},release(){},async execute(sql,args){
    sqls.push(sql);
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(sql.startsWith('SELECT p.user_id'))return [owner&&active?[{id:'user'}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u JOIN auth_sessions'))return [!owner&&active?[{id:'user'}]:[]];
    if(sql.startsWith('SELECT podcast_id FROM podcast_publications'))return [related?[{podcast_id:args[0]}]:[]];
    if(sql.startsWith('SELECT id FROM podcast_tags'))return [[]];
    if(sql.startsWith('INSERT INTO')){inserted.push([sql,args]);return [{affectedRows:1}]}
    throw Error(`unexpected ${sql}`);
  }};
  return {pool:{async getConnection(){return conn}},sqls,inserted,unpublish(){related=false},admin(){owner=false},revoke(){active=false},failCommit(){commitFail=true}};
}
test('valid owner upload creates sanitized private files and a published DB revision; domain failures clean files',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-submit-'));try {
    const cover=join(root,'input.png');await writeFile(cover,await sharp({create:{width:12,height:12,channels:3,background:'#0aa'}}).png().toBuffer());
    const f=poolFixture(),directory=join(root,'media'),service=createPodcastUploadService(f.pool,Buffer.alloc(32,1),directory);
    const result=await service.submit(actor,metadata,audio,cover);assert.equal(result.status,'published');assert.ok(f.sqls.some(sql=>sql.startsWith('INSERT INTO podcast_publications')));
    const revision=f.inserted.find(([sql])=>sql.startsWith('INSERT INTO podcast_revisions'));const coverKey=revision[1][4],audioKey=revision[1][5];
    assert.deepEqual(await readFile(join(directory,'audio',`${audioKey}.mp3`)),await readFile(audio));assert.equal((await sharp(await readFile(join(directory,'covers',`${coverKey}.webp`))).metadata()).format,'webp');
    const beforeA=(await readdir(join(directory,'audio'))).sort(),beforeC=(await readdir(join(directory,'covers'))).sort();
    f.unpublish();await assert.rejects(service.submit(actor,{...metadata,related:['44444444-4444-4444-8444-444444444444']},audio,cover),{code:'RELATED_UNAVAILABLE'});
    assert.deepEqual((await readdir(join(directory,'audio'))).sort(),beforeA);assert.deepEqual((await readdir(join(directory,'covers'))).sort(),beforeC);
    f.revoke();await assert.rejects(service.submit(actor,metadata,audio,cover),{code:'FORBIDDEN'});assert.deepEqual((await readdir(join(directory,'audio'))).sort(),beforeA);
  } finally {await rm(root,{recursive:true,force:true})}
});
test('valid admin upload creates a pending working revision and never publishes',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-submit-'));try{
    const cover=join(root,'input.png');await writeFile(cover,await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).png().toBuffer());
    const f=poolFixture();f.admin();const service=createPodcastUploadService(f.pool,Buffer.alloc(32,1),join(root,'media'));
    const result=await service.submit(actor,{...metadata,confirmation:'ارسال برای بررسی'},audio,cover);assert.equal(result.status,'pending');assert.ok(f.sqls.some(sql=>sql.startsWith('INSERT INTO podcast_working_copies')));assert.ok(!f.sqls.some(sql=>sql.startsWith('INSERT INTO podcast_publications')));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('unknown commit outcome preserves media rather than deleting a possibly published podcast',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-uncertain-'));try {
    const cover=join(root,'input.png');await writeFile(cover,await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).png().toBuffer());
    const f=poolFixture();f.failCommit();const dir=join(root,'media'),service=createPodcastUploadService(f.pool,Buffer.alloc(32,1),dir);
    await assert.rejects(service.submit(actor,metadata,audio,cover),{name:'Error'});
    assert.equal((await readdir(join(dir,'audio'))).length,1);assert.equal((await readdir(join(dir,'covers'))).length,1);
  }finally{await rm(root,{recursive:true,force:true})}
});

test('edit intake stages only replacements and removes them after a definite denial, not an uncertain commit',async()=>{
 const root=await mkdtemp(join(tmpdir(),'edit-intake-'));const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rev='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',oldAudio='cccccccc-cccc-4ccc-8ccc-cccccccccccc',oldCover='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 try {
  const inputCover=join(root,'cover.png');await writeFile(inputCover,await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).png().toBuffer());
  let active=true,failCommit=false;const writes=[];
  const conn={async beginTransaction(){},async rollback(){},async commit(){if(failCommit)throw Error('commit lost')},release(){},async execute(sql,args){
   if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
   if(sql.startsWith('SELECT u.id,'))return [active?[{isOwner:0,isAdmin:1,canEditOthers:0}]:[]];
   if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:'user',revisionId:rev,audioKey:oldAudio,audioFormat:'mp3',audioBytes:8,coverKey:oldCover}]];
   if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_working_copies')||sql.startsWith('SELECT id FROM podcast_tags'))return [[]];
   if(sql.startsWith('INSERT')||sql.startsWith('UPDATE')){writes.push([sql,args]);return [{affectedRows:1}]};throw Error(sql);
  }};
  const dir=join(root,'media');await (await import('node:fs/promises')).mkdir(join(dir,'audio'),{recursive:true});await (await import('node:fs/promises')).mkdir(join(dir,'covers'),{recursive:true});await writeFile(join(dir,'audio',`${oldAudio}.mp3`),'12345678');await writeFile(join(dir,'covers',`${oldCover}.webp`),await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).webp().toBuffer());const service=createPodcastUploadService({async getConnection(){return conn}},Buffer.alloc(32,1),dir),data={...metadata,confirmation:'ارسال برای بررسی'};
  const unchanged=await service.submitEdit(actor,id,rev,data,null,null);assert.equal(unchanged.status,'pending');
  const first=writes.find(([sql])=>sql.startsWith('INSERT INTO podcast_revisions'));assert.equal(first[1][4],oldCover);assert.equal(first[1][5],oldAudio);
  active=false;await assert.rejects(service.submitEdit(actor,id,rev,data,audio,inputCover),{code:'FORBIDDEN'});assert.deepEqual(await readdir(join(dir,'audio')),[`${oldAudio}.mp3`]);assert.deepEqual(await readdir(join(dir,'covers')),[`${oldCover}.webp`]);
  active=true;failCommit=true;await assert.rejects(service.submitEdit(actor,id,rev,data,audio,inputCover));assert.equal((await readdir(join(dir,'audio'))).length,2);assert.equal((await readdir(join(dir,'covers'))).length,2);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('edit rejects missing or invalid retained media before publishing or queuing',async()=>{
 const root=await mkdtemp(join(tmpdir(),'edit-missing-'));const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rev='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',oldAudio='cccccccc-cccc-4ccc-8ccc-cccccccccccc',oldCover='dddddddd-dddd-4ddd-8ddd-dddddddddddd';const events=[];
 try{const conn={async beginTransaction(){},async rollback(){events.push('rollback')},async commit(){events.push('commit')},release(){},async execute(sql){
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT u.id,'))return [[{isOwner:0,isAdmin:1,canEditOthers:0}]];
  if(sql.startsWith('SELECT p.author_id AS authorId'))return [[{authorId:'user',revisionId:rev,audioKey:oldAudio,audioFormat:'mp3',audioBytes:8,coverKey:oldCover}]];
  if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_working_copies'))return [[]];events.push(sql);throw Error('unexpected write');
 }};const service=createPodcastUploadService({async getConnection(){return conn}},Buffer.alloc(32,1),root);
 await assert.rejects(service.submitEdit(actor,id,rev,{...metadata,confirmation:'ارسال برای بررسی'},null,null),{code:'MEDIA_UNAVAILABLE'});assert.ok(events.includes('rollback'));assert.ok(!events.includes('commit'));
 }finally{await rm(root,{recursive:true,force:true})}
});
