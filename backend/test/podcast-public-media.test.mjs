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
  await writeFile(join(dir,'audio',`${audio}.mp3`),'0123456789');await writeFile(join(dir,'covers',`${cover}.webp`),'cover');
  let published=true,queries=0;const pool={async execute(sql,args){queries++;assert.match(sql,/FROM podcast_publications/);assert.doesNotMatch(sql,/working/);assert.deepEqual(args,[id]);return [published?[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]:[]]}};
  const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes(pool,dir));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const base=`http://127.0.0.1:${server.address().port}/podcasts/${id}`;let r=await fetch(`${base}/audio`,{headers:{Range:'bytes=2-5'}});assert.equal(r.status,206);assert.equal(await r.text(),'2345');assert.equal(r.headers.get('content-range'),'bytes 2-5/10');assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.equal(r.headers.get('cache-control'),'no-store');
    r=await fetch(`${base}/audio`,{headers:{Range:'bytes=-3'}});assert.equal(await r.text(),'789');
    assert.equal((await fetch(`${base}/audio`,{headers:{Range:'bytes=99-100'}})).status,416);assert.equal((await fetch(`${base}/audio`,{headers:{Range:'bytes=0-1,3-4'}})).status,416);
    r=await fetch(`${base}/cover`);assert.equal(r.headers.get('content-type'),'image/webp');assert.equal(await r.text(),'cover');
    let before=queries;assert.equal((await fetch(`${base}/private`)).status,404);assert.equal(queries,before);
    published=false;r=await fetch(`${base}/audio`);assert.equal(r.status,404);assert.equal(r.headers.get('cache-control'),'no-store');
    published=true;await rm(join(dir,'audio',`${audio}.mp3`));await symlink('/etc/passwd',join(dir,'audio',`${audio}.mp3`));assert.equal((await fetch(`${base}/audio`)).status,404);
  } finally {await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
});
