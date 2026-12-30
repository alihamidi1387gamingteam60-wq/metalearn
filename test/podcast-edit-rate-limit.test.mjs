import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const tagUtils={};new Function('exports',ts.transpileModule(readFileSync('src/features/administration/tag-utils.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(tagUtils);
test('a definite pre-claim edit rate limit preserves staged audio for an explicit retry',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Event']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 class EditRateLimitError extends Error {constructor(code='RATE_LIMITED'){super(code)}}let edits=0;const discarded=[],sent=[];
 const mocks={'../tag-utils':tagUtils,'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'next/navigation':{useRouter:()=>({push(){},refresh(){}})},'@/components/ui/toast/toast':{showToast(){}},'./podcast-edit-errors':{editErrorMessage:()=> 'Wait before retrying'},'./RelatedPodcastPicker':{RelatedPodcastPicker:()=>null},'./PodcastSubmitDialog':{PodcastSubmitDialog:({onConfirm})=>React.createElement('button',{onClick:onConfirm},'confirm')},'./podcast-upload-api':{EditRateLimitError,stagePodcastAudio:async()=> 'staged-id',discardPodcastAudio:id=>discarded.push(id),editPodcast:async data=>{sent.push(data);if(++edits<=2)throw new EditRateLimitError(edits===1?'RATE_LIMITED':'BUSY');return {status:'pending',cleanupComplete:true}},uploadPodcast(){throw Error('unexpected')}}};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastUploadForm.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(mod.exports.PodcastUploadForm,{owner:false,edit:{id:'id',revisionId:'revision',title:'Title',description:'Text',tags:['#x'],related:[]},onSubmitted(){}})));const input=document.querySelector('input[type=file]');await act(async()=>{Object.defineProperty(input,'files',{configurable:true,value:[{name:'audio.mp3',size:100}]});input.dispatchEvent(new Event('change',{bubbles:true}));await Promise.resolve()});const submit=[...document.querySelectorAll('button')].find(e=>e.textContent==='Submit for review');assert.equal(submit.disabled,false);
 const attempt=async()=>{await act(async()=>submit.click());await act(async()=>[...document.querySelectorAll('button')].find(e=>e.textContent==='confirm').click())};await attempt();assert.match(document.body.textContent,/Wait before retrying/);assert.deepEqual(discarded,[]);assert.equal(submit.disabled,false);assert.equal(sent[0].stagedAudio,'staged-id');await attempt();assert.equal(sent[1].stagedAudio,'staged-id');assert.deepEqual(discarded,[]);assert.equal(submit.disabled,false);await attempt();assert.equal(sent[2].stagedAudio,'staged-id');assert.deepEqual(discarded,[]);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
