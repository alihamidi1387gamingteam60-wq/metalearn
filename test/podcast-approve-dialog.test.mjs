import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('podcast approval requires confirmation and cannot dismiss while submitting',async()=>{
 const dom=new JSDOM('<div id="root"></div>'),old={};for(const k of ['window','document','HTMLElement','HTMLInputElement','HTMLDialogElement','Event']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false};
 const {createRoot}=await import('react-dom/client');let confirmed=0,cancelled=0;
 const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})}};
 const sharedJs=ts.transpileModule(readFileSync('src/features/administration/AdminReviewDialogs.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,shared={exports:{}};new Function('require','module','exports',sharedJs)(name=>name in mocks?mocks[name]:require(name),shared,shared.exports);mocks['../AdminReviewDialogs']=shared.exports;
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastApproveDialog.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);const root=createRoot(document.getElementById('root'));
 try{const render=busy=>React.createElement(record.exports.PodcastApproveDialog,{busy,onCancel:()=>cancelled++,onConfirm:()=>confirmed++});await act(async()=>root.render(render(false)));const action=[...document.querySelectorAll('button')].find(b=>b.textContent==='تأیید و انتشار');assert.equal(action.disabled,true);await act(async()=>{const input=document.querySelector('input');Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(input,'تایید');input.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(action.disabled,false);await act(async()=>action.click());assert.equal(confirmed,1);await act(async()=>root.render(render(true)));assert.equal(action.disabled,true);await act(async()=>document.querySelector('dialog').dispatchEvent(new Event('cancel',{cancelable:true})));assert.equal(cancelled,0);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
