import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../dist/app.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';

const actor={userId:'actor',sessionId:'session'};
test('upload route requires CSRF and a live principal and validates multipart before invoking submission',async()=>{
  let enabled=true,valid=true,calls=0;const dir=await mkdtemp(join(tmpdir(),'podcast-route-'));
  const authorization=createAuthorization(async token=>valid&&token==='ok'?{user:{id:actor.userId},sessionId:actor.sessionId,roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
  const podcastUpload={mediaDirectory:dir,async allow(received){assert.deepEqual(received,actor);return enabled?'ok':'forbidden'},async submit(received,metadata,audio,cover){calls++;assert.deepEqual(received,actor);assert.equal(metadata.title,'title');assert.equal((await readFile(audio)).toString(),'audio');const bytes=await readFile(cover);if(bytes.length===10*1024*1024)assert.equal(bytes[0],0);else assert.equal(bytes.toString(),'cover');return {id:'id',revisionId:'revision',status:'pending'}}};
  const server=createApp(['http://localhost:3000'],{authorization,podcastUpload}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`;const cookie='metalearn-access=ok';
    const csrf=await fetch(`${base}/csrf`,{headers:{Cookie:cookie}});const token=(await csrf.json()).data.csrfToken;const csrfCookie=csrf.headers.get('set-cookie').split(';')[0];
    const form=()=>{const f=new FormData();f.set('metadata',JSON.stringify({title:'title'}));f.set('audio',new Blob(['audio']),'test.mp3');f.set('cover',new Blob(['cover']),'test.png');return f};
    const post=(headers,body=form())=>fetch(`${base}/podcasts/submit`,{method:'POST',headers,body});
    assert.equal((await post({Cookie:cookie})).status,403);assert.equal(calls,0);
    const headers={Cookie:`${cookie}; ${csrfCookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token};
    let response=await post(headers);assert.equal(response.status,201);assert.equal((await response.json()).data.status,'pending');assert.equal(calls,1);
    enabled=false;assert.equal((await post(headers)).status,403);assert.equal(calls,1);enabled=true;
    const invalid=new FormData();invalid.set('metadata','{}');invalid.set('audio',new Blob(['audio']),'x.mp3');assert.equal((await post(headers,invalid)).status,400);assert.equal(calls,1);
    const huge=new FormData();huge.set('metadata','{}');huge.set('audio',new Blob(['audio']),'x.mp3');huge.set('cover',new Blob([new Uint8Array(10*1024*1024+1)]),'x.png');assert.equal((await post(headers,huge)).status,413);assert.equal(calls,1);
    const maximum=form();maximum.set('cover',new Blob([new Uint8Array(10*1024*1024)]),'x.png');assert.equal((await post(headers,maximum)).status,201);assert.equal(calls,2);
    const long=form();long.set('metadata',JSON.stringify({title:'title',description:'پ'.repeat(9000)}));assert.ok(Buffer.byteLength(long.get('metadata'))>16384);assert.equal((await post(headers,long)).status,201);assert.equal(calls,3);
    valid=false;assert.equal((await post(headers)).status,401);assert.equal(calls,3);
  } finally {await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
});
