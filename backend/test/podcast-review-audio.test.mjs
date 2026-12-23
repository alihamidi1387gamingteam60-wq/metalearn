import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import express from 'express';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createPodcastUploadService} from '../dist/modules/cms/content/podcasts/services/podcast-upload-service.js';
import {createPodcastUploadRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-upload-routes.js';
const id='11111111-1111-4111-8111-111111111111',key='22222222-2222-4222-8222-222222222222';
test('review audio checks live authorization and only other authors pending revisions',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'review-audio-'));await mkdir(join(dir,'audio'));await writeFile(join(dir,'audio',`${key}.mp3`),'0123456789');let active=true,grant=true,pending=true,self=false,queries=0;
 const pool={async execute(sql,args){queries++;assert.match(sql,/w.status='pending'/);assert.match(sql,/p.author_id<>u.id/);assert.match(sql,/g.permission='podcasts:approve'/);assert.match(sql,/s.status='active'/);assert.deepEqual(args,['reviewer','session',id]);return [active&&grant&&pending&&!self?[{audioKey:key,audioFormat:'mp3',coverKey:null}]:[]]}};
 const auth=createAuthorization(async token=>token==='ok'?{user:{id:'reviewer'},sessionId:'session',roles:['admin'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const app=express();app.use((req,_res,next)=>{req.cookies={'metalearn-access':req.headers.cookie?.includes('ok')?'ok':''};next()});app.use('/podcasts',createPodcastUploadRoutes(auth,createPodcastUploadService(pool,Buffer.alloc(32,1),dir)));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try {const url=`http://127.0.0.1:${server.address().port}/podcasts/review/${id}/audio`,headers={Cookie:'metalearn-access=ok',Range:'bytes=2-5'};let r=await fetch(url,{headers});assert.equal(r.status,206);assert.equal(await r.text(),'2345');assert.equal(r.headers.get('cache-control'),'no-store');for(const change of [()=>active=false,()=>{active=true;grant=false},()=>{grant=true;pending=false},()=>{pending=true;self=true}]){change();assert.equal((await fetch(url,{headers})).status,404)}const count=queries;assert.equal((await fetch(url)).status,401);assert.equal(queries,count)}finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
});
