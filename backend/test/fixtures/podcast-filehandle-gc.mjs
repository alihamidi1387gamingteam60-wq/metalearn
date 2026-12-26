import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import http from 'node:http';
import express from 'express';
import {createPodcastPublicMediaRoutes} from '../../dist/modules/cms/content/podcasts/routes/podcast-public-media-routes.js';

assert.ok(global.gc,'run with --expose-gc');
const id='11111111-1111-4111-8111-111111111111',audio='22222222-2222-4222-8222-222222222222',warnings=[];
process.on('warning',warning=>{if(/FileHandle|Closing file descriptor/i.test(warning.message))warnings.push(warning.message)});
const dir=await mkdtemp(join(tmpdir(),'podcast-filehandle-gc-'));await mkdir(join(dir,'audio'));await writeFile(join(dir,'audio',`${audio}.mp3`),Buffer.alloc(1024*1024));
const app=express();app.use('/podcasts',createPodcastPublicMediaRoutes({async execute(){return [[{audioKey:audio,audioFormat:'mp3'}]]}},dir));
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const url=`http://127.0.0.1:${server.address().port}/podcasts/${id}/audio`;
try {
 for(let i=0;i<350;i++){
  await new Promise(resolve=>{const req=http.get(url);req.on('error',()=>{});req.on('socket',()=>setTimeout(()=>{req.destroy();resolve()},1))});
  if(i%5===0){global.gc();await new Promise(resolve=>setTimeout(resolve,1))}
 }
 for(let i=0;i<6;i++){global.gc();await new Promise(resolve=>setTimeout(resolve,20))}
 assert.deepEqual(warnings,[]);
} finally {await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true})}
