import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('upload uses same-origin CSRF, reports actual progress and does not retry failures',async()=>{
  const priorFetch=globalThis.fetch,priorXhr=globalThis.XMLHttpRequest;let sends=0,fail=false,last,csrfCalls=0;const progress=[];
  globalThis.fetch=async (url,options)=>{csrfCalls++;assert.equal(url,'/api/v1/admin/csrf');assert.equal(options.credentials,'same-origin');return Response.json({data:{csrfToken:'a'.repeat(43)}})};
  globalThis.XMLHttpRequest=class {upload={};status=201;response={data:{status:'published'}};open(method,url){assert.equal(method,'POST');assert.equal(url,'/api/v1/admin/podcasts/submit')}setRequestHeader(k,v){assert.equal(k,'X-CSRF-Token');assert.equal(v,'a'.repeat(43))}send(body){sends++;last=body;queueMicrotask(()=>{if(fail)this.onerror();else{this.upload.onprogress({lengthComputable:true,loaded:25,total:100});this.onload()}})}};
  try {
    const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
    const data={audio:new File(['x'],'audio.mp3'),cover:new File(['y'],'cover.png'),title:'Title',description:'Text',tags:['#a'],related:[],confirmation:'تایید نهایی'};
    assert.deepEqual(await record.exports.uploadPodcast(data,value=>progress.push(value)),{status:'published'});assert.deepEqual(progress,[25]);assert.equal(last.get('audio').name,'audio.mp3');assert.equal(JSON.parse(last.get('metadata')).confirmation,'تایید نهایی');
    fail=true;await assert.rejects(record.exports.uploadPodcast(data,()=>{}));assert.equal(sends,2);assert.equal(csrfCalls,2);
  }finally{globalThis.fetch=priorFetch;globalThis.XMLHttpRequest=priorXhr}
});
