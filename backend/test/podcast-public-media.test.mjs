import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import express from 'express';
import {createPodcastPublicMediaRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-public-media-routes.js';
const id='11111111-1111-4111-8111-111111111111',audio='22222222-2222-4222-8222-222222222222',cover='33333333-3333-4333-8333-333333333333';
test('public media serves only published revisions, safely supports single ranges and blocks private files',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'podcast-public-'));await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));
  await writeFile(join(dir,'audio',`${audio}.mp3`),'0123456789');await writeFile(join(dir,'audio',`${audio}.m4a`),'m4a-audio');await writeFile(join(dir,'covers',`${cover}.webp`),'cover');
  let published=true,queries=0,format='mp3';const pool={async execute(sql,args){queries++;assert.match(sql,/FROM podcast_publications/);assert.doesNotMatch(sql,/working/);assert.deepEqual(args,[id]);return [published?[{audioKey:audio,audioFormat:format,coverKey:cover}]:[]]}};
  const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes(pool,dir));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}/podcasts/${id}`;let r=await fetch(`${base}/audio`,{headers:{Range:'bytes=2-5'}});assert.equal(r.status,206);assert.equal(await r.text(),'2345');assert.equal(r.headers.get('content-range'),'bytes 2-5/10');assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.equal(r.headers.get('cache-control'),'no-store');
    r=await fetch(`${base}/audio`,{headers:{Range:'bytes=-3'}});assert.equal(await r.text(),'789');
    assert.equal((await fetch(`${base}/audio`,{headers:{Range:'bytes=99-100'}})).status,416);assert.equal((await fetch(`${base}/audio`,{headers:{Range:'bytes=0-1,3-4'}})).status,416);
    r=await fetch(`${base}/download`);assert.equal(r.status,200);assert.equal(r.headers.get('content-disposition'),'attachment; filename="podcast.mp3"');assert.equal(await r.text(),'0123456789');format='m4a';r=await fetch(`${base}/download`);assert.equal(r.headers.get('content-disposition'),'attachment; filename="podcast.m4a"');assert.equal(r.headers.get('content-type'),'audio/mp4');assert.equal(await r.text(),'m4a-audio');format='mp3';
    r=await fetch(`${base}/cover`);assert.equal(r.headers.get('content-type'),'image/webp');assert.equal(await r.text(),'cover');
    let before=queries;assert.equal((await fetch(`${base}/private`)).status,404);assert.equal(queries,before);
    published=false;r=await fetch(`${base}/download`);assert.equal(r.status,404);r=await fetch(`${base}/audio`);assert.equal(r.status,404);assert.equal(r.headers.get('cache-control'),'no-store');
    published=true;await rm(join(dir,'audio',`${audio}.mp3`));await symlink('/etc/passwd',join(dir,'audio',`${audio}.mp3`));assert.equal((await fetch(`${base}/audio`)).status,404);
  } finally {await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
});

test('disconnects while opening or stating media still close the file explicitly',async()=>{
  const {sendPodcastMedia}=await import('../dist/modules/cms/content/podcasts/routes/podcast-public-media-routes.js');
  const {open}=await import('node:fs/promises');const dir=await mkdtemp(join(tmpdir(),'podcast-race-'));await mkdir(join(dir,'audio'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');
  const media={audioKey:audio,audioFormat:'mp3'},req={get(){throw Error('range should not be read after disconnect')}},errors=[];
  try {
    for(const stage of ['open','stat']) {
      let release,entered,closed=0;const waiting=new Promise(resolve=>{release=resolve}),reached=new Promise(resolve=>{entered=resolve}),res={destroyed:false};
      const opener=async(path,flags)=>{const file=await open(path,flags);if(stage==='open'){entered();await waiting}
        return {async stat(){if(stage==='stat'){entered();await waiting}return file.stat()},async close(){closed++;await file.close()},createReadStream(){throw Error('stream should not start after disconnect')}}};
      const task=sendPodcastMedia(req,res,error=>errors.push(error),media,'audio',dir,opener);await reached;res.destroyed=true;release();await task;assert.equal(closed,1,stage);
    }
    assert.deepEqual(errors,[]);
  } finally {await rm(dir,{recursive:true,force:true})}
});

test('file handle closes on invalid range, stream setup failure and client abort',async()=>{
  const {sendPodcastMedia}=await import('../dist/modules/cms/content/podcasts/routes/podcast-public-media-routes.js');const {open}=await import('node:fs/promises');const http=await import('node:http');const {Readable}=await import('node:stream');
  const dir=await mkdtemp(join(tmpdir(),'podcast-lifecycle-'));await mkdir(join(dir,'audio'));await writeFile(join(dir,'audio',`${audio}.mp3`),Buffer.alloc(2*1024*1024,1));
  let opens=0,closes=0,streams=0,failSetup=false,failRead=false,errors=[];
  const opener=async(path,flags)=>{const file=await open(path,flags);opens++;return {stat:()=>file.stat(),createReadStream(options){streams++;if(failSetup)throw Error('simulated stream error');if(failRead)return new Readable({read(){this.destroy(Error('simulated read failure'))}});return file.createReadStream(options)},async close(){closes++;await file.close()}}};
  const tasks=new Set(),app=express();app.get('/audio',(req,res,next)=>{const task=sendPodcastMedia(req,res,next,{audioKey:audio,audioFormat:'mp3'},'audio',dir,opener);tasks.add(task);void task.finally(()=>tasks.delete(task));return task});app.use((error,req,res,next)=>{errors.push(error.message);if(!res.headersSent)res.sendStatus(500);else next(error)});
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const url=`http://127.0.0.1:${server.address().port}/audio`;
  try {
    let response=await fetch(url,{headers:{Range:'bytes=999999999-'}});assert.equal(response.status,416);await response.arrayBuffer();
    failSetup=true;response=await fetch(url);assert.equal(response.status,500);await response.arrayBuffer();failSetup=false;
    await new Promise((resolve,reject)=>{const request=http.get(url,res=>res.once('data',()=>{res.destroy();resolve()}));request.on('error',reject)});
    failRead=true;await new Promise(resolve=>{const request=http.get(url,res=>{res.on('error',resolve);res.on('end',resolve);res.resume()});request.on('error',resolve)});failRead=false;
    await new Promise(resolve=>server.close(resolve));await Promise.all([...tasks]);assert.equal(opens,4);assert.equal(closes,opens);assert.equal(streams,3);assert.deepEqual(errors,['simulated stream error']);
  } finally {if(server.listening)await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
});

test('recorder photo is only readable through a published podcast and never selects the publisher',async()=>{
 let published=true,hasPhoto=true;const calls=[],key='44444444-4444-4444-8444-444444444444';
 const pool={async execute(sql,args){calls.push(['sql',sql,args]);assert.match(sql,/FROM podcast_publications pub/);assert.match(sql,/u\.id=p\.author_id/);assert.doesNotMatch(sql,/published_by|working_copies/);assert.deepEqual(args,[id]);return [published?[{photoKey:hasPhoto?key:null}]:[]]}},photos={async read(received){calls.push(['read',received]);assert.equal(received,key);return Buffer.from('webp-image')}};
 const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes(pool,undefined,photos));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const url=`http://127.0.0.1:${server.address().port}/podcasts/${id}/author-photo`;
 try{let r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/webp');assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.equal(await r.text(),'webp-image');assert.equal(calls.filter(x=>x[0]==='read').length,1);
  published=false;r=await fetch(url);assert.equal(r.status,404);assert.equal(calls.filter(x=>x[0]==='read').length,1);published=true;hasPhoto=false;assert.equal((await fetch(url)).status,404);assert.equal(calls.filter(x=>x[0]==='read').length,1);
  const before=calls.length;assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/podcasts/not-an-id/author-photo`)).status,404);assert.equal(calls.length,before);
 }finally{await new Promise(r=>server.close(r))}
});

test('application wires the existing avatar reader to public podcast photo only',async()=>{
 const {createApp}=await import('../dist/app.js'),{createAuthorization}=await import('../dist/modules/authorization/middleware/authorization.js');const key='44444444-4444-4444-8444-444444444444';
 const pool={async execute(sql){assert.match(sql,/u\.id=p\.author_id/);return [[{photoKey:key}]]}},photos={async read(value){assert.equal(value,key);return Buffer.from('image')}};
 const authorization=createAuthorization(async()=>null,false),server=createApp([],{podcastPublicMediaPool:pool,avatarPhotos:photos,authorization,logSink:()=>{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const response=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/${id}/author-photo`);assert.equal(response.status,200);assert.equal(await response.text(),'image')}finally{await new Promise(r=>server.close(r))}
});

test('social cover produces bounded JPEG only from the published cover',async()=>{
 const sharp=(await import('sharp')).default,dir=await mkdtemp(join(tmpdir(),'podcast-social-'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'covers',`${cover}.webp`),await sharp({create:{width:80,height:80,channels:3,background:'#00aacc'}}).webp().toBuffer());
 let published=true,queries=0;const pool={async execute(sql,args){queries++;assert.match(sql,/FROM podcast_publications p/);assert.match(sql,/r\.id=p\.revision_id AND r\.podcast_id=p\.podcast_id/);assert.doesNotMatch(sql,/working/);assert.deepEqual(args,[id]);return [published?[{coverKey:cover}]:[]]}};
 const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes(pool,dir));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const url=`http://127.0.0.1:${server.address().port}/podcasts/${id}/social-cover`;
 try{let r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.equal(r.headers.get('cache-control'),'no-store');const image=Buffer.from(await r.arrayBuffer()),meta=await sharp(image).metadata();assert.equal(meta.format,'jpeg');assert.equal(meta.width,1200);assert.equal(meta.height,630);published=false;assert.equal((await fetch(url)).status,404);const before=queries;assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/podcasts/bad/social-cover`)).status,404);assert.equal(queries,before);published=true;await rm(join(dir,'covers',`${cover}.webp`));await symlink('/etc/passwd',join(dir,'covers',`${cover}.webp`));assert.equal((await fetch(url)).status,404)}finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})}
});

test('social cover transforms have a per-process concurrency ceiling',async()=>{
 let entered=0,release;const blocked=new Promise(r=>release=r),pool={async execute(){entered++;await blocked;return [[]]}};const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const url=`http://127.0.0.1:${server.address().port}/podcasts/${id}/social-cover`;
 try{const a=fetch(url),b=fetch(url);while(entered<2)await new Promise(r=>setTimeout(r,5));const busy=await fetch(url);assert.equal(busy.status,503);assert.equal((await busy.json()).error.code,'BUSY');release();assert.equal((await a).status,404);assert.equal((await b).status,404);assert.equal((await fetch(url)).status,404)}finally{release();await new Promise(r=>server.close(r))}
});
