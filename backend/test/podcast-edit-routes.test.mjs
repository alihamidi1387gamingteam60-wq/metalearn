import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createApp} from '../dist/app.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {PodcastEditError} from '../dist/modules/cms/content/podcasts/services/podcast-edit-service.js';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rev='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',origin='http://localhost:3000';
test('edit endpoints require authentication and CSRF, recheck target and reject stale/pending requests',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'edit-route-')),calls=[];let denied=false,pending=false,limited=false;
 const auth=createAuthorization(async token=>token==='ok'?{user:{id:'user'},sessionId:'session',roles:['user','admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={mediaDirectory:dir,temporary:{async claim(actor,key){calls.push(['claim',actor,key]);return {path:'/staged',async dispose(){calls.push(['dispose'])}}}},async editDetail(actor,podcast){calls.push(['detail',actor,podcast]);if(denied)throw new PodcastEditError('FORBIDDEN');return {revisionId:rev,hasPending:pending,owner:false}},async allowEdit(actor,podcast,review){calls.push(['allow',actor,podcast,review]);if(denied)throw new PodcastEditError('FORBIDDEN');if(pending)throw new PodcastEditError('CONFLICT');return limited?{status:'limited',retryAfterSeconds:37}:{status:'ok'}},async submitEdit(actor,podcast,expected,metadata,audio,cover,review){calls.push(['submit',actor,podcast,expected,metadata,audio,cover,review]);if(expected!==rev)throw new PodcastEditError('CONFLICT');return {status:'pending',cleanupComplete:true}}};
 const server=createApp([origin],{authorization:auth,podcastUpload:service}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin`,csrf=await fetch(`${base}/csrf`,{headers:{Origin:origin}}),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Origin:origin,Cookie:`${cookie}; metalearn-access=ok`,'X-CSRF-Token':token};
  const url=`${base}/podcasts/edit/${id}`;assert.equal((await fetch(url)).status,401);
  let result=await fetch(url,{headers});assert.equal(result.status,200);assert.equal((await result.json()).data.revisionId,rev);
  const form=expected=>{const f=new FormData();f.set('metadata',JSON.stringify({title:'Title'}));f.set('expectedRevision',expected);f.set('stagedAudio','staged-id');return f};
  assert.equal((await fetch(url,{method:'POST',headers:{...headers,'X-CSRF-Token':'bad'},body:form(rev)})).status,403);
  pending=true;assert.equal((await fetch(url,{method:'POST',headers,body:form(rev)})).status,409);assert.equal(calls.filter(x=>x[0]==='submit').length,0);pending=false;
  assert.equal((await fetch(url,{method:'POST',headers,body:form(id)})).status,409);assert.ok(calls.some(x=>x[0]==='dispose'));
  result=await fetch(url,{method:'POST',headers,body:form(rev)});assert.equal(result.status,200);assert.equal((await result.json()).data.status,'pending');assert.equal(calls.filter(x=>x[0]==='submit').length,2);
  result=await fetch(`${base}/podcasts/review/${id}/edit`,{method:'POST',headers,body:form(rev)});assert.equal(result.status,200);assert.equal(calls.filter(x=>x[0]==='allow').at(-1)[3],true);assert.equal(calls.filter(x=>x[0]==='submit').at(-1)[7],true);
  // A valid 9,000-character Persian description can exceed 16 KiB once UTF-8 encoded.
  const longForm=new FormData(),longDescription='پ'.repeat(9000);longForm.set('metadata',JSON.stringify({title:'Title',description:longDescription,tags:['#تست'],related:[],confirmation:'ارسال برای بررسی'}));longForm.set('expectedRevision',rev);assert.ok(Buffer.byteLength(longForm.get('metadata'),'utf8')>16384);result=await fetch(url,{method:'POST',headers,body:longForm});assert.equal(result.status,200);assert.equal(calls.filter(x=>x[0]==='submit').at(-1)[4].description,longDescription);
  const overLimit=new FormData();overLimit.set('metadata','x'.repeat(128*1024+1));overLimit.set('expectedRevision',rev);const before=calls.filter(x=>x[0]==='submit').length;result=await fetch(url,{method:'POST',headers,body:overLimit});assert.equal(result.status,400);assert.equal((await result.json()).error.code,'INVALID_UPLOAD');assert.equal(calls.filter(x=>x[0]==='submit').length,before);
  limited=true;const beforeLimited=calls.length;result=await fetch(url,{method:'POST',headers,body:form(rev)});assert.equal(result.status,429);assert.equal(result.headers.get('retry-after'),'37');assert.equal((await result.json()).error.code,'RATE_LIMITED');assert.ok(!calls.slice(beforeLimited).some(x=>x[0]==='claim'||x[0]==='submit'));limited=false;
  denied=true;assert.equal((await fetch(url,{headers})).status,403);assert.equal((await fetch(url,{method:'POST',headers,body:form(rev)})).status,403);
 }finally{await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
});
