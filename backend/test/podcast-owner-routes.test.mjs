import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../dist/app.js';
import {OwnerPodcastError} from '../dist/modules/cms/content/podcasts/services/podcast-owner-service.js';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
const id='11111111-1111-4111-8111-111111111111';
test('podcast detail and media delegate authorization to service; delete requires CSRF',async()=>{
  let mediaMissing=false;const calls=[];const auth=createAuthorization(async token=>token==='owner'||token==='admin'?{user:{id:token},sessionId:'session',roles:[token],expiresAt:new Date(Date.now()+30000)}:null,false);
  const service={async detail(actor,selected,working){calls.push(['detail',actor,selected,working]);return {title:'Title'}},async media(){calls.push(['media']);return null},async remove(actor,selected,title){calls.push(['remove',actor,selected,title]);return {cleanupComplete:true}},async approve(actor,selected,revision){calls.push(['approve',actor,selected,revision]);if(mediaMissing)throw new OwnerPodcastError('MEDIA_UNAVAILABLE');return {status:'published'}}};
  const server=createApp(['http://localhost:3000'],{authorization:auth,podcastOwner:service}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const root=`http://127.0.0.1:${server.address().port}/api/v1/admin`,path=`${root}/podcasts/detail/${id}`;
    assert.equal((await fetch(path)).status,401);assert.equal((await fetch(path,{headers:{Cookie:'metalearn-access=admin'}})).status,200);assert.equal((await fetch(`${path}/media/audio`,{headers:{Cookie:'metalearn-access=admin'}})).status,404);assert.equal(calls[0][1].userId,'admin');
    assert.equal((await fetch(`${path}?working=1`,{headers:{Cookie:'metalearn-access=owner'}})).status,200);assert.equal(calls.at(-1)[3],true);
    const csrf=await fetch(`${root}/csrf`),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0];const body=JSON.stringify({confirmTitle:'Title'});
    assert.equal((await fetch(path,{method:'DELETE',headers:{Cookie:'metalearn-access=owner','Content-Type':'application/json'},body})).status,403);
    const headers={Cookie:`metalearn-access=owner; ${cookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token,'Content-Type':'application/json'};const result=await fetch(path,{method:'DELETE',headers,body});assert.equal(result.status,200);assert.equal((await result.json()).data.cleanupComplete,true);assert.equal(calls.at(-1)[0],'remove');
    const approvePath=`${root}/podcasts/review/${id}/approve`,approveBody=JSON.stringify({revisionId:id,confirmation:'تایید'});
    assert.equal((await fetch(approvePath,{method:'PUT',headers:{Cookie:'metalearn-access=admin','Content-Type':'application/json'},body:approveBody})).status,403);
    const reviewHeaders={...headers,Cookie:`metalearn-access=admin; ${cookie}`};assert.equal((await fetch(approvePath,{method:'PUT',headers:reviewHeaders,body:JSON.stringify({revisionId:id,confirmation:'wrong'})})).status,400);
    const approved=await fetch(approvePath,{method:'PUT',headers:reviewHeaders,body:approveBody});assert.equal(approved.status,200);assert.equal(calls.at(-1)[0],'approve');assert.equal(calls.at(-1)[1].userId,'admin');mediaMissing=true;const missing=await fetch(approvePath,{method:'PUT',headers:reviewHeaders,body:approveBody});assert.equal(missing.status,422);assert.equal((await missing.json()).error.code,'MEDIA_UNAVAILABLE');
    const adminHeaders={...headers,Cookie:`metalearn-access=admin; ${cookie}`};assert.equal((await fetch(path,{method:'DELETE',headers:adminHeaders,body})).status,200);assert.equal(calls.at(-1)[1].userId,'admin');
  }finally{await new Promise(r=>server.close(r))}
});

test('rejection requires authentication, CSRF and a nonempty bounded reason; notices use authenticated principal',async()=>{
 const calls=[];const auth=createAuthorization(async token=>token==='author'||token==='admin'?{user:{id:token},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={async reject(...args){calls.push(['reject',...args]);return {cleanupComplete:true}},async notifications(...args){calls.push(['notices',...args]);return []}};
 const server=createApp(['http://localhost:3000'],{authorization:auth,podcastOwner:service}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const root=`http://127.0.0.1:${server.address().port}/api/v1/admin`,path=`${root}/podcasts/review/${id}/reject`,body=JSON.stringify({revisionId:id,reason:'  دلیل  '});
 assert.equal((await fetch(path,{method:'PUT',headers:{Cookie:'metalearn-access=admin','Content-Type':'application/json'},body})).status,403);
 const csrf=await fetch(`${root}/csrf`),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=admin; ${cookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token,'Content-Type':'application/json'};
 assert.equal((await fetch(path,{method:'PUT',headers,body:JSON.stringify({revisionId:id,reason:'   '})})).status,400);assert.equal((await fetch(path,{method:'PUT',headers,body})).status,200);assert.equal(calls[0][1].userId,'admin');assert.equal(calls[0][4],'دلیل');
 const notices=`${root}/podcasts/my-notifications`;assert.equal((await fetch(notices)).status,401);assert.equal((await fetch(`${notices}?offset=-1`,{headers:{Cookie:'metalearn-access=author'}})).status,400);assert.equal((await fetch(`${notices}?offset=7`,{headers:{Cookie:'metalearn-access=author'}})).status,200);assert.equal(calls[1][1].userId,'author');assert.equal(calls[1][2],7);
 }finally{await new Promise(r=>server.close(r))}
});
