import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('editing reuses the upload form, preserves unchanged media and submits using the displayed revision',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const k of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Event']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;const {createRoot}=await import('react-dom/client');
 const calls=[],navigation=[];const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'next/navigation':{useRouter:()=>({push:x=>navigation.push(x),refresh:()=>navigation.push('refresh')})},'@/components/ui/toast/toast':{showToast(){}},'./podcast-upload-api':{editPodcast:async data=>{calls.push(data);return {status:'pending',cleanupComplete:true}},uploadPodcast:()=>{throw Error('unexpected creation')},stagePodcastAudio:()=>{throw Error('unexpected upload')},discardPodcastAudio(){}},'./PodcastSubmitDialog':{PodcastSubmitDialog:({onConfirm})=>React.createElement('button',{onClick:onConfirm},'confirm')},'./RelatedPodcastPicker':{RelatedPodcastPicker:()=>null}};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastUploadForm.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);const root=createRoot(document.getElementById('root'));
 try{const edit={id:'podcast',revisionId:'rev',title:'Original',description:'Description',tags:['#tag'],related:[]};await act(async()=>root.render(React.createElement(record.exports.PodcastUploadForm,{owner:false,edit,onSubmitted(){}})));
  assert.equal(document.querySelector('input[placeholder="Enter a title"]').value,'Original');const submit=[...document.querySelectorAll('button')].find(e=>e.textContent==='Submit for review');assert.equal(submit.disabled,true);
  const title=document.querySelector('input[placeholder="Enter a title"]');await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'Updated');title.dispatchEvent(new Event('input',{bubbles:true}));title.dispatchEvent(new Event('change',{bubbles:true}))});assert.equal(submit.disabled,false);
  await act(async()=>submit.click());await act(async()=>[...document.querySelectorAll('button')].find(e=>e.textContent==='confirm').click());
  assert.equal(calls.length,1);assert.equal(calls[0].id,'podcast');assert.equal(calls[0].revisionId,'rev');assert.equal(calls[0].title,'Updated');assert.equal(calls[0].stagedAudio,null);assert.equal(calls[0].cover,null);assert.equal(calls[0].confirmation,'ارسال برای بررسی');assert.deepEqual(navigation,['/admin/podcasts/mine','refresh']);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
