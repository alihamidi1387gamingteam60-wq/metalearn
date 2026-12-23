import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('permanent deletion requires exact title and cannot be dismissed while busy',async()=>{
  const dom=new JSDOM('<div id="root"></div>'),originals={};for(const k of ['window','document','HTMLElement','HTMLInputElement','HTMLDialogElement','Event','MouseEvent']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false};
  const {createRoot}=await import('react-dom/client');const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})}};
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastDeleteDialog.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));let confirmed=0,cancelled=0;const render=async busy=>act(async()=>root.render(React.createElement(record.exports.PodcastDeleteDialog,{title:'عنوان',busy,onCancel:()=>cancelled++,onConfirm:()=>confirmed++})));
  const type=async value=>act(async()=>{const input=document.querySelector('input');Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))});
  try {await render(false);const action=[...document.querySelectorAll('button')].find(b=>b.textContent==='تأیید حذف دائمی');assert.ok(action.disabled);await type('عنوان ');assert.ok(action.disabled);await type('عنوان');assert.equal(action.disabled,false);await act(async()=>action.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(confirmed,1);await render(true);assert.ok(action.disabled);assert.equal([...document.querySelectorAll('button')].find(b=>b.textContent==='انصراف').disabled,true);assert.equal(cancelled,0)}finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
