import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createPodcastPublicListRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-public-list-routes.js';

test('public latest list selects only published revisions and returns minimal bounded data',async()=>{
 let fail=false,queries=0;const pool={async query(sql){queries++;assert.match(sql,/FROM podcast_publications pub/);assert.match(sql,/r\.id=pub\.revision_id AND r\.podcast_id=pub\.podcast_id/);assert.match(sql,/ORDER BY ranked\.publishedAt DESC, ranked\.id DESC LIMIT 8/);assert.match(sql,/ROW_NUMBER\(\) OVER \(ORDER BY p\.created_at ASC, p\.id ASC\)/);assert.doesNotMatch(sql,/working|audio_key|cover_key|email/);if(fail)throw Error('db');return [[{id:'id',title:'Title',authorName:'Author',episodeNumber:'12',secret:'never expose'}]]}};
 const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));app.use((err,req,res,next)=>res.sendStatus(503));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{let r=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/latest`);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{data:[{id:'id',title:'Title',authorName:'Author',episodeNumber:12}]});fail=true;r=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/latest`);assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(queries,2)}finally{await new Promise(resolve=>server.close(resolve))}
});
