import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,utimes,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createTemporaryAudioStore} from '../dist/modules/cms/content/podcasts/services/podcast-temporary-audio.js';
const actor={userId:'user',sessionId:'session'},other={userId:'other',sessionId:'session'};
test('temporary audio is private, single-use, deletable and expires',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'podcast-temp-')),source=join(dirname(fileURLToPath(import.meta.url)),'fixtures/podcast-audio/valid.mp3'),store=createTemporaryAudioStore(dir);
 try {const a=await store.stage(actor,source);assert.equal(await store.inspect(other,a.id),null);assert.equal(await store.inspect({...actor,sessionId:'other'},a.id),null);assert.ok((await readFile((await store.inspect(actor,a.id)).path)).length);assert.equal(await store.claim(other,a.id),null);
 const claims=await Promise.all([store.claim(actor,a.id),store.claim(actor,a.id)]);assert.equal(claims.filter(Boolean).length,1);await claims.find(Boolean).dispose();
 const b=await store.stage(actor,source);await store.remove(other,b.id);assert.ok(await store.inspect(actor,b.id));await store.remove(actor,b.id);assert.equal(await store.inspect(actor,b.id),null);
 const c=await store.stage(actor,source),path=join(dir,'temporary-audio',`ready-${c.id}`),old=new Date(Date.now()-26*3600*1000);await utimes(path,old,old);await store.clean();assert.equal(await store.inspect(actor,c.id),null);assert.deepEqual(await readdir(join(dir,'temporary-audio')),[]);
 }finally{await rm(dir,{recursive:true,force:true})}
});
