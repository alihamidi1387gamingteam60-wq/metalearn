import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import sharp from 'sharp';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createCsrfRouter} from '../dist/modules/security/csrf.js';
import {createPodcastUploadService} from '../dist/modules/cms/content/podcasts/services/podcast-upload-service.js';
import {createPodcastUploadRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-upload-routes.js';
import {createPodcastPublicMediaRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-public-media-routes.js';
import {createPodcastOwnerService} from '../dist/modules/cms/content/podcasts/services/podcast-owner-service.js';

test('multipart upload to published playback and private admin submission with mocked DB',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'podcast-e2e-'));let owner=true,allow=true;const revisions=new Map(),published=new Map(),working=new Map(),authors=new Map();
  const conn={async beginTransaction(){},async commit(){},async rollback(){},release(){},async execute(sql,args){
    if(sql.startsWith('INSERT INTO auth_rate_limits'))return [{affectedRows:1}];
    if(sql.startsWith('SELECT attempts, expires_at'))return [[{attempts:1,expires_at:new Date(Date.now()+3600000)}]];
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'user'}]];
    if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [owner&&allow?[{user_id:'user'}]:[]];
    if(sql.startsWith('SELECT u.id FROM users u JOIN auth_sessions'))return [!owner&&allow?[{id:'user'}]:[]];
    if(sql.startsWith('SELECT revision_id AS revisionId FROM podcast_publications'))return [published.has(args[0])?[{revisionId:published.get(args[0])}]:[]];
    if(sql.startsWith('SELECT audio_key AS audioKey'))return [revisions.has(args[0])?[revisions.get(args[0])]:[]];
    if(sql.startsWith('INSERT INTO podcasts ')){authors.set(args[0],args[1]);return [{affectedRows:1}]}
    if(sql.startsWith('INSERT INTO podcast_working_copies')){working.set(args[0],args[1]);return [{affectedRows:1}]}
    if(sql.includes('FROM podcasts p LEFT JOIN podcast_publications')){const revisionId=working.get(args[0]);return [revisionId?[{id:args[0],revisionId,title:'Podcast',authorId:authors.get(args[0]),status:'pending'}]:[]]}
    if(sql.startsWith('DELETE FROM podcast_working_copies')){working.delete(args[0]);return [{affectedRows:1}]}
    if(sql.startsWith('INSERT INTO podcast_revisions')){revisions.set(args[0],{audioKey:args[5],audioFormat:args[6],audioBytes:args[7],coverKey:args[4]});return [{affectedRows:1}]}
    if(sql.startsWith('INSERT INTO podcast_publications')){published.set(args[0],args[1]);return [{affectedRows:1}]}
    if(sql.startsWith('SELECT id FROM podcast_tags'))return [[]];
    if(sql.startsWith('INSERT INTO'))return [{affectedRows:1}];
    throw Error(`unexpected ${sql}`);
  }};
  const pool={async getConnection(){return conn},async execute(sql,args){
    if(sql.includes('FROM podcasts p JOIN podcast_working_copies w'))return [allow&&args[0]!=='user'&&working.has(args[2])?[revisions.get(working.get(args[2]))]:[]];
    if(sql.includes('FROM podcast_publications p JOIN podcast_revisions'))return [published.has(args[0])?[revisions.get(published.get(args[0]))]:[]];
    if(sql.startsWith('SELECT u.id FROM users u JOIN auth_sessions'))return [allow?[{id:'user'}]:[]];
    throw Error(`unexpected ${sql}`);
  }};
  const auth=createAuthorization(async token=>['ok','other'].includes(token)?{user:{id:token==='ok'?'user':'other'},sessionId:token==='ok'?'session':'other-session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
  const app=express();app.use(express.json({limit:'16kb'}));app.use(cookieParser());app.use('/api/v1/admin',createCsrfRouter(['http://localhost:3000'],false));
  const uploadService=createPodcastUploadService(pool,Buffer.alloc(32,1),dir);
  app.use('/api/v1/admin/podcasts',createPodcastUploadRoutes(auth,uploadService));
  app.use('/api/v1/podcasts',createPodcastPublicMediaRoutes(pool,dir));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}`,csrf=await fetch(`${base}/api/v1/admin/csrf`),token=(await csrf.json()).data.csrfToken;
    const headers={Cookie:`metalearn-access=ok; ${csrf.headers.get('set-cookie').split(';')[0]}`,Origin:'http://localhost:3000','X-CSRF-Token':token};
    const audio=await readFile(join(dirname(fileURLToPath(import.meta.url)),'fixtures/podcast-audio/valid.mp3'));
    const image=await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).png().toBuffer();
    const form=(phrase,overrides={})=>{const f=new FormData();f.set('metadata',JSON.stringify({title:'Podcast',description:'Description',tags:['#test'],related:[],confirmation:phrase,...overrides}));f.set('audio',new Blob([audio]),'spoofed-name.bin');f.set('cover',new Blob([image]),'anything.bin');return f};
    for(const invalid of [{title:' '},{description:' '},{tags:[]}]) {const rejected=await fetch(`${base}/api/v1/admin/podcasts/submit`,{method:'POST',headers,body:form('تایید نهایی',invalid)});assert.equal(rejected.status,400);assert.equal(revisions.size,0);}
    let response=await fetch(`${base}/api/v1/admin/podcasts/submit`,{method:'POST',headers,body:form('تایید نهایی')});assert.equal(response.status,201);let created=(await response.json()).data;assert.equal(created.status,'published');
    response=await fetch(`${base}/api/v1/podcasts/${created.id}/audio`);assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),audio);
    response=await fetch(`${base}/api/v1/podcasts/${created.id}/cover`);assert.equal(response.status,200);assert.equal((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).format,'webp');
    const rejectedStage=new FormData();rejectedStage.set('audio',new Blob([audio]),'input.mp3');assert.equal((await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers:{Cookie:'metalearn-access=ok'},body:rejectedStage})).status,403);
    const badAudio=new FormData();badAudio.set('audio',new Blob(['not a real audio file']),'renamed.mp3');
    response=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:badAudio});assert.equal(response.status,400);assert.equal((await response.json()).error.code,'INVALID_AUDIO');
    const video=await readFile(join(dirname(fileURLToPath(import.meta.url)),'fixtures/podcast-audio/video.mp4'));const badVideo=new FormData();badVideo.set('audio',new Blob([video]),'video.m4a');response=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:badVideo});assert.equal(response.status,400);assert.equal((await response.json()).error.code,'INVALID_AUDIO');
    const emptyStage=new FormData();response=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:emptyStage});assert.equal(response.status,400);assert.equal((await response.json()).error.code,'INVALID_UPLOAD');
    const stageForm=new FormData();stageForm.set('audio',new Blob([audio]),'input.mp3');response=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:stageForm});if(response.status===503){await new Promise(resolve=>setTimeout(resolve,50));response=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:stageForm})}assert.equal(response.status,201);const staged=(await response.json()).data.id;
    assert.equal((await fetch(`${base}/api/v1/admin/podcasts/audio/stage/${staged}`,{headers})).status,404);
    const another=new FormData();another.set('audio',new Blob([audio]),'input.mp3');
    const tempResponse=await fetch(`${base}/api/v1/admin/podcasts/audio/stage`,{method:'POST',headers,body:another});assert.equal(tempResponse.status,201);const tempId=(await tempResponse.json()).data.id;
    const privateDir=join(dir,'temporary-audio',`ready-${tempId}`);assert.ok((await readFile(join(privateDir,'audio'))).length);
    const foreign={...headers,Cookie:headers.Cookie.replace('metalearn-access=ok','metalearn-access=other')};
    assert.equal((await fetch(`${base}/api/v1/admin/podcasts/audio/stage/${tempId}`,{method:'DELETE',headers:foreign})).status,204);assert.ok((await readFile(join(privateDir,'audio'))).length);
    assert.equal((await fetch(`${base}/api/v1/admin/podcasts/audio/stage/${tempId}`,{method:'DELETE',headers})).status,204);await assert.rejects(readFile(join(privateDir,'audio')),{code:'ENOENT'});
    const pendingForm=form('ارسال برای بررسی');pendingForm.delete('audio');pendingForm.set('stagedAudio',staged);
    owner=false;response=await fetch(`${base}/api/v1/admin/podcasts/submit`,{method:'POST',headers,body:pendingForm});
assert.equal(response.status,201);created=(await response.json()).data;assert.equal(created.status,'pending');assert.equal((await fetch(`${base}/api/v1/podcasts/${created.id}/audio`)).status,404);assert.equal((await fetch(`${base}/api/v1/admin/podcasts/audio/stage/${staged}`,{headers})).status,404);
    const pendingMedia=revisions.get(created.revisionId);const permanent=join(dir,'audio',`${pendingMedia.audioKey}.${pendingMedia.audioFormat}`);
    assert.deepEqual(await readFile(permanent),audio);await uploadService.temporary.clean();assert.deepEqual(await readFile(permanent),audio);
    const reviewHeaders={...headers,Cookie:headers.Cookie.replace('metalearn-access=ok','metalearn-access=other')};
    response=await fetch(`${base}/api/v1/admin/podcasts/review/${created.id}/audio`,{headers:reviewHeaders});assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),audio);
    owner=true;await createPodcastOwnerService(pool,dir).approve({userId:'other',sessionId:'other-session'},created.id,created.revisionId);
    response=await fetch(`${base}/api/v1/podcasts/${created.id}/audio`);assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),audio);assert.deepEqual(await readFile(permanent),audio);

    allow=false;assert.equal((await fetch(`${base}/api/v1/admin/podcasts/submit`,{method:'POST',headers,body:form('ارسال برای بررسی')})).status,403);
  } finally {await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
});
