import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('audio stages immediately with actual progress, final submission references it without retry',async()=>{
  const priorFetch=globalThis.fetch,priorXhr=globalThis.XMLHttpRequest;let sends=0,fail=false,serverError=null,last,finals=0;const progress=[];let uploaded=0;
  globalThis.fetch=async (url,options)=>{assert.equal(options.credentials,'same-origin');if(url==='/api/v1/admin/csrf')return Response.json({data:{csrfToken:'a'.repeat(43)}});assert.equal(url,'/api/v1/admin/podcasts/submit');finals++;last=options.body;return Response.json({data:{status:'published'}},{status:201})};
  globalThis.XMLHttpRequest=class {upload={};status=201;response={data:{id:'11111111-1111-4111-8111-111111111111'}};open(method,url){assert.equal(method,'POST');assert.equal(url,'/api/v1/admin/podcasts/audio/stage')}setRequestHeader(k,v){assert.equal(k,'X-CSRF-Token');assert.equal(v,'a'.repeat(43))}send(body){sends++;assert.equal(body.get('audio').name,'audio.mp3');queueMicrotask(()=>{if(fail)this.onerror();else if(serverError){this.status=serverError.status;this.response=serverError.response;this.onload()}else{this.upload.onprogress({lengthComputable:false,loaded:3,total:0});this.upload.onprogress({lengthComputable:true,loaded:25,total:100});this.upload.onload();this.onload()}})}};
  try {
    const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
    const audio=new File(['x'],'audio.mp3'),id=await record.exports.stagePodcastAudio(audio,new AbortController().signal,value=>progress.push(value),()=>uploaded++);
    assert.deepEqual(progress,[null,25,100]);assert.equal(uploaded,1);
    const data={stagedAudio:id,cover:new File(['y'],'cover.png'),title:'Title',description:'Text',tags:['#a'],related:[],confirmation:'تایید نهایی'};
    assert.deepEqual(await record.exports.uploadPodcast(data),{status:'published'});assert.equal(last.get('audio'),null);assert.equal(last.get('stagedAudio'),id);assert.equal(JSON.parse(last.get('metadata')).confirmation,'تایید نهایی');assert.equal(finals,1);
    fail=true;await assert.rejects(record.exports.stagePodcastAudio(audio,new AbortController().signal,()=>{},()=>{}));assert.equal(sends,2);
    fail=false;for(const [status,code,expected] of [[400,'INVALID_AUDIO','INVALID_AUDIO'],[400,'INVALID_UPLOAD','UPLOAD_FAILED'],[413,'PAYLOAD_TOO_LARGE','AUDIO_TOO_LARGE'],[403,'FORBIDDEN','ACCESS_DENIED'],[429,'RATE_LIMITED','RATE_LIMITED'],[500,null,'UPLOAD_FAILED']]){serverError={status,response:{error:{code}}};await assert.rejects(record.exports.stagePodcastAudio(audio,new AbortController().signal,()=>{},()=>{}),{message:expected})}
  }finally{globalThis.fetch=priorFetch;globalThis.XMLHttpRequest=priorXhr}
});
