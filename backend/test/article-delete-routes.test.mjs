import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createCsrfRouter} from '../dist/modules/security/csrf.js';
import {createArticleDeleteRoutes} from '../dist/modules/cms/content/articles/routes/article-delete-routes.js';
import {ArticleDeleteError} from '../dist/modules/cms/content/articles/services/article-delete-service.js';
const id='11111111-1111-4111-8111-111111111111',rev='22222222-2222-4222-8222-222222222222';
test('article deletion route enforces auth, CSRF, exact shape and authorization errors',async()=>{
 const calls=[];let denied=false;const auth=createAuthorization(async token=>token==='ok'?{user:{id:'user'},sessionId:'session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={remove:async(...args)=>{calls.push(args);if(denied)throw new ArticleDeleteError('FORBIDDEN');return {jobId:id,cleanupComplete:false}},status:async()=>({cleanupComplete:false})};
 const app=express();app.use(express.json());app.use(cookieParser());app.use('/api/v1/admin',createCsrfRouter(['http://localhost:3000'],false));app.use('/api/v1/admin/articles',createArticleDeleteRoutes(auth,service));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const base=`http://127.0.0.1:${server.address().port}`,csrf=await fetch(`${base}/api/v1/admin/csrf`),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token,'Content-Type':'application/json'},body={revisionId:rev,workingRevisionId:null,title:'Title'};
 const send=(b,h=headers)=>fetch(`${base}/api/v1/admin/articles/published/${id}`,{method:'DELETE',headers:h,body:JSON.stringify(b)});
 assert.equal((await send(body,{})).status,403);assert.equal((await send({...body,extra:'x'})).status,400);assert.equal((await send({...body,workingRevisionId:'bad'})).status,400);assert.equal(calls.length,0);
 let response=await send(body);assert.equal(response.status,200);assert.deepEqual((await response.json()).data,{jobId:id,cleanupComplete:false});assert.deepEqual(calls[0].slice(1),[id,rev,null,'Title']);
 denied=true;assert.equal((await send(body)).status,403);response=await fetch(`${base}/api/v1/admin/articles/deletion-jobs/${id}`,{headers});assert.equal(response.status,200);assert.deepEqual((await response.json()).data,{cleanupComplete:false});
 }finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
});
