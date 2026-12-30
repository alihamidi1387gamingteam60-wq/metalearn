import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import {createAuthorization} from '../dist/modules/authorization/middleware/authorization.js';
import {createCsrfRouter} from '../dist/modules/security/csrf.js';
import {createArticleCreateRoutes} from '../dist/modules/cms/content/articles/routes/article-create-routes.js';

test('article uploads enforce CSRF and accept bounded multipart drafts and submissions',async()=>{
 const calls=[];const auth=createAuthorization(async token=>token==='ok'?{user:{id:'user'},sessionId:'session',roles:['user'],expiresAt:new Date(Date.now()+30000)}:null,false);
 const service={allow:async()=> 'ok',submit:async(...args)=>{calls.push(args);return {id:'id',revisionId:'revision',status:args[4].draft?'draft':'pending'}}};
 const app=express();app.use(cookieParser());app.use('/api/v1/admin',createCsrfRouter(['http://localhost:3000'],false));app.use('/api/v1/admin/articles',createArticleCreateRoutes(auth,service));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{const base=`http://127.0.0.1:${server.address().port}`,csrf=await fetch(`${base}/api/v1/admin/csrf`),token=(await csrf.json()).data.csrfToken,cookie=csrf.headers.get('set-cookie').split(';')[0],headers={Cookie:`metalearn-access=ok; ${cookie}`,Origin:'http://localhost:3000','X-CSRF-Token':token};
  const form=(cover=false)=>{const f=new FormData();f.set('metadata',JSON.stringify({title:'',confirmation:'draft'}));if(cover)f.set('cover',new Blob(['png']), 'cover.png');return f};
  assert.equal((await fetch(`${base}/api/v1/admin/articles/draft`,{method:'POST',body:form()})).status,403);
  let res=await fetch(`${base}/api/v1/admin/articles/draft`,{method:'POST',headers,body:form()});assert.equal(res.status,201);assert.equal(calls[0][2],null);assert.equal(calls[0][4].draft,true);
  res=await fetch(`${base}/api/v1/admin/articles/submit`,{method:'POST',headers,body:form()});assert.equal(res.status,400);
  res=await fetch(`${base}/api/v1/admin/articles/submit`,{method:'POST',headers,body:form(true)});assert.equal(res.status,201);assert.deepEqual(calls[1][2],Buffer.from('png'));
  const reviewed=form(true);reviewed.set('metadata',JSON.stringify({title:'Reviewed',confirmation:'تایید نهایی',reviewId:'article-id',reviewRevisionId:'revision-id'}));res=await fetch(`${base}/api/v1/admin/articles/submit`,{method:'POST',headers,body:reviewed});assert.equal(res.status,201);assert.deepEqual(calls[2][4].review,{id:'article-id',revisionId:'revision-id'});assert.equal(calls[2][1].reviewId,undefined);
 }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
});
