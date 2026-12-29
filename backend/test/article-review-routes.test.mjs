import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createCsrfRouter} from '../dist/modules/security/csrf.js';
import {createArticleReviewRoutes} from '../dist/modules/cms/content/articles/routes/article-review-routes.js';
import {ArticleReviewError} from '../dist/modules/cms/content/articles/services/article-review-service.js';
const id='11111111-1111-4111-8111-111111111111',revision='22222222-2222-4222-8222-222222222222';
test('review routes require session, CSRF and exact confirmation, forwarding the expected revision',async()=>{
 const calls=[];const auth=createAuthorization(async token=>token==='ok'?{user:{id:'reviewer'},sessionId:'session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={detail:async()=>({revisionId:revision}),decide:async(...args)=>{calls.push(args);if(args[3]==='reject')throw new ArticleReviewError('FORBIDDEN');return {status:'published'}}};
 const app=express();app.use(express.json());app.use(cookieParser());app.use('/api/v1/admin',createCsrfRouter(['http://localhost:3000'],false));app.use('/api/v1/admin/articles',createArticleReviewRoutes(auth,service));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const base=`http://127.0.0.1:${server.address().port}`,csrf=await fetch(`${base}/api/v1/admin/csrf`),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token,'Content-Type':'application/json'};
  const send=(action,body,h=headers)=>fetch(`${base}/api/v1/admin/articles/review/${id}/${action}`,{method:'POST',headers:h,body:JSON.stringify(body)});
  assert.equal((await send('approve',{revisionId:revision,reason:'',confirmation:'تایید نهایی'},{})).status,403);
  assert.equal((await send('approve',{revisionId:revision,reason:'',confirmation:'wrong'})).status,400);assert.equal(calls.length,0);
  assert.equal((await send('approve',{revisionId:revision,reason:'',confirmation:'تایید نهایی'})).status,200);assert.deepEqual(calls[0].slice(1),[id,revision,'approve','']);
  assert.equal((await send('reject',{revisionId:revision,reason:' ',confirmation:'رد درخواست'})).status,400);
  assert.equal((await send('reject',{revisionId:revision,reason:'Reason',confirmation:'رد درخواست'})).status,403);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
