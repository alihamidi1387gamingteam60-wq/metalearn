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
    const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
    const audio=new File(['x'],'audio.mp3'),id=await record.exports.stagePodcastAudio(audio,new AbortController().signal,value=>progress.push(value),()=>uploaded++);
    assert.deepEqual(progress,[null,25,100]);assert.equal(uploaded,1);
    const data={stagedAudio:id,cover:new File(['y'],'cover.png'),title:'Title',description:'Text',tags:['#a'],related:[],confirmation:'تایید نهایی'};
    assert.deepEqual(await record.exports.uploadPodcast(data),{status:'published'});assert.equal(last.get('audio'),null);assert.equal(last.get('stagedAudio'),id);assert.equal(JSON.parse(last.get('metadata')).confirmation,'تایید نهایی');assert.equal(finals,1);
    fail=true;await assert.rejects(record.exports.stagePodcastAudio(audio,new AbortController().signal,()=>{},()=>{}));assert.equal(sends,2);
    fail=false;for(const [status,code,expected] of [[400,'INVALID_AUDIO','INVALID_AUDIO'],[400,'INVALID_UPLOAD','UPLOAD_FAILED'],[413,'PAYLOAD_TOO_LARGE','AUDIO_TOO_LARGE'],[403,'FORBIDDEN','ACCESS_DENIED'],[429,'RATE_LIMITED','RATE_LIMITED'],[503,'BUSY','BUSY'],[503,'OTHER','UPLOAD_FAILED'],[500,null,'UPLOAD_FAILED']]){serverError={status,response:{error:{code}}};await assert.rejects(record.exports.stagePodcastAudio(audio,new AbortController().signal,()=>{},()=>{}),{message:expected})}
  }finally{globalThis.fetch=priorFetch;globalThis.XMLHttpRequest=priorXhr}
});
test('edit responses surface actionable errors without retrying uncertain requests',async()=>{
 const prior=globalThis.fetch;let status=200,code=null,requests=0,csrfFail=false,invalidSuccess=false;
 globalThis.fetch=async url=>{if(url==='/api/v1/admin/csrf'){if(csrfFail)throw Error('offline');return Response.json({data:{csrfToken:'a'.repeat(43)}})}requests++;if(status===200)return Response.json({data:invalidSuccess?{}:{status:'published',cleanupComplete:true}});return code?Response.json({error:{code}},{status}):new Response('error',{status})};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
 const input={id:'id',revisionId:'revision',stagedAudio:null,cover:null,title:'عنوان',description:'متن',tags:['#الف'],related:[],confirmation:'تایید نهایی'};
 try{assert.deepEqual(await record.exports.editPodcast(input),{status:'published',cleanupComplete:true});for(const [http,server,expected] of [[400,'INVALID_UPLOAD','INVALID_UPLOAD'],[409,'RELATED_UNAVAILABLE','RELATED_UNAVAILABLE'],[422,'MEDIA_UNAVAILABLE','MEDIA_UNAVAILABLE'],[403,'CSRF_ERROR','FORBIDDEN'],[413,null,'PAYLOAD_TOO_LARGE'],[429,null,'RATE_LIMITED'],[500,null,'EDIT_UNCERTAIN']]){status=http;code=server;const before=requests;await assert.rejects(record.exports.editPodcast(input),{message:expected});assert.equal(requests,before+1)}status=200;invalidSuccess=true;await assert.rejects(record.exports.editPodcast(input),{message:'EDIT_UNCERTAIN'});csrfFail=true;const before=requests;await assert.rejects(record.exports.editPodcast(input),{message:'CSRF_UNAVAILABLE'});assert.equal(requests,before)}finally{globalThis.fetch=prior}
});
test('edit error copy distinguishes validation from uncertain result',()=>{
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-edit-errors.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,record={exports:{}};class EditRateLimitError extends Error {constructor(retryAfterSeconds){super('RATE_LIMITED');this.retryAfterSeconds=retryAfterSeconds}}new Function('require','module','exports',js)(name=>name==='./podcast-upload-api'?{EditRateLimitError}:require(name),record,record.exports);const message=record.exports.editErrorMessage;
 assert.match(message(Error('RELATED_UNAVAILABLE'),true),/مرتبط/);assert.match(message(Error('INVALID_UPLOAD'),true),/اطلاعات یا فایل/);assert.match(message(Error('EDIT_UNCERTAIN'),true),/نتیجه ثبت مشخص نیست/);assert.match(message(Error('FORBIDDEN'),true),/نشست/);assert.match(message(new EditRateLimitError(61),true),/۲ دقیقه/);
});
test('explicit edit rate limit carries bounded retry time, while an ambiguous 429 is not marked safe to reuse audio',async()=>{
 const prior=globalThis.fetch;let body={error:{code:'RATE_LIMITED'}},header='37',requests=0;
 globalThis.fetch=async url=>url==='/api/v1/admin/csrf'?Response.json({data:{csrfToken:'a'.repeat(43)}}):(requests++,Response.json(body,{status:429,headers:header?{'Retry-After':header}:{}}));
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);const api=record.exports;
 const input={id:'id',revisionId:'revision',stagedAudio:'staged',cover:null,title:'x',description:'x',tags:['#x'],related:[],confirmation:'تایید نهایی'};
 try{await assert.rejects(api.editPodcast(input),e=>e instanceof api.EditRateLimitError&&e.retryAfterSeconds===37);header='999999';await assert.rejects(api.editPodcast(input),e=>e instanceof api.EditRateLimitError&&e.retryAfterSeconds===null);body={error:{code:'OTHER'}};await assert.rejects(api.editPodcast(input),e=>!(e instanceof api.EditRateLimitError));assert.equal(requests,3)}finally{globalThis.fetch=prior}
});
test('edit proxy forwards Retry-After and request ID without changing the response',async()=>{
 const prior=globalThis.fetch;globalThis.fetch=async()=>Response.json({error:{code:'RATE_LIMITED'}},{status:429,headers:{'Retry-After':'32','X-Request-Id':'request-id'}});
 const js=ts.transpileModule(readFileSync('src/app/api/v1/admin/podcasts/edit/[id]/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
 try{const request=new Request('http://localhost/api/v1/admin/podcasts/edit/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',{method:'POST',body:'data'});const result=await record.exports.POST(request,{params:Promise.resolve({id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'})});assert.equal(result.status,429);assert.equal(result.headers.get('retry-after'),'32');assert.equal(result.headers.get('x-request-id'),'request-id');assert.equal((await result.json()).error.code,'RATE_LIMITED')}finally{globalThis.fetch=prior}
});

test('explicit capacity and request limits are actionable and preserve the distinction from uncertain failures',async()=>{
 const prior=globalThis.fetch;let status=503,code='BUSY';
 globalThis.fetch=async url=>url==='/api/v1/admin/csrf'?Response.json({data:{csrfToken:'a'.repeat(43)}}):Response.json({error:{code}},{status});
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/podcast-upload-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(require,mod,mod.exports);const api=mod.exports;
 const common={stagedAudio:'staged',cover:new File(['x'],'cover.png'),title:'x',description:'x',tags:['#x'],related:[],confirmation:'x'};
 try {for(const [http,errorCode] of [[503,'BUSY'],[429,'RATE_LIMITED']]){status=http;code=errorCode;await assert.rejects(api.uploadPodcast(common),e=>e instanceof api.EditRateLimitError&&e.message===errorCode);await assert.rejects(api.editPodcast({...common,id:'id',revisionId:'r'}),e=>e instanceof api.EditRateLimitError&&e.message===errorCode)}status=503;code='OTHER';await assert.rejects(api.editPodcast({...common,id:'id',revisionId:'r'}),e=>!(e instanceof api.EditRateLimitError));await assert.rejects(api.uploadPodcast(common),e=>!(e instanceof api.EditRateLimitError));}finally{globalThis.fetch=prior}
});
