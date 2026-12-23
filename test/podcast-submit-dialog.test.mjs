import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('owner and staff must enter their distinct exact confirmation and cannot cancel during upload',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};for(const k of ['window','document','HTMLElement','HTMLInputElement','HTMLDialogElement','Event','MouseEvent']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false};
  const {createRoot}=await import('react-dom/client');let confirmed=0,cancelled=0;
  const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})}};
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastSubmitDialog.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));const click=async element=>act(async()=>element.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  const type=async value=>act(async()=>{const el=document.querySelector('input');Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}))});
  const render=async (owner,busy=false,progress=37,uploaded=false)=>act(async()=>root.render(React.createElement(record.exports.PodcastSubmitDialog,{key:String(owner),owner,busy,progress,uploaded,onCancel:()=>cancelled++,onConfirm:()=>confirmed++})));
  try {
    await render(true);let action=[...document.querySelectorAll('button')].find(b=>b.textContent==='انتشار');assert.equal(action.disabled,true);await type('تایید');assert.equal(action.disabled,true);await type('تایید نهایی');assert.equal(action.disabled,false);await click(action);assert.equal(confirmed,1);
    await render(true,true);assert.equal(action.disabled,true);assert.equal(document.querySelector('progress').value,37);assert.equal([...document.querySelectorAll('button')].find(b=>b.textContent==='انصراف').disabled,true);
    await render(true,true,null);assert.equal(document.querySelector('progress').hasAttribute('value'),false);
    await render(true,true,100,true);assert.match(document.body.textContent,/در حال پردازش سرور/);assert.equal(document.querySelector('progress').value,100);
    await render(false);action=[...document.querySelectorAll('button')].find(b=>b.textContent==='ارسال');await type('تایید نهایی');assert.equal(action.disabled,true);await type('ارسال برای بررسی');assert.equal(action.disabled,false);await click(action);assert.equal(confirmed,2);await click([...document.querySelectorAll('button')].find(b=>b.textContent==='انصراف'));assert.equal(cancelled,1);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
