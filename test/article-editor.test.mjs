import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {build} from 'esbuild';
const require=createRequire(import.meta.url);

test('Tiptap editor renders right-to-left and supports basic formatting, code and tables',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),originals={};
 for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','Element','Node','MutationObserver','DOMParser','getComputedStyle','MouseEvent','KeyboardEvent','Event','requestAnimationFrame','cancelAnimationFrame']){
  originals[key]=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value:dom.window[key],writable:true,configurable:true});
 }
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const result=await build({entryPoints:['src/features/administration/articles/ArticleEditor.tsx'],bundle:true,write:false,platform:'node',format:'cjs',external:['react','react-dom','react/jsx-runtime'],loader:{'.css':'empty'},plugins:[{name:'locale',setup(build){build.onResolve({filter:/^@\/hooks\/use-locale$/},()=>({path:'locale',namespace:'mock'}));build.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'exports.useLocale = () => ({language: "fa"});',loader:'js'}))}}]});
 const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);
 const {createRoot}=await import('react-dom/client');const root=createRoot(document.getElementById('root'));
 const click=async text=>{const button=[...document.querySelectorAll('button')].find(element=>element.textContent===text);assert.ok(button,text);await act(async()=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})))};
 try {
  await act(async()=>root.render(React.createElement(mod.exports.default)));
  const editable=document.querySelector('[contenteditable=true]');assert.ok(editable);assert.equal(editable.getAttribute('dir'),'rtl');assert.match(document.body.textContent,/متن ذخیره نمی‌شود/);
  await click('درشت');assert.equal([...document.querySelectorAll('button')].find(b=>b.textContent==='درشت').getAttribute('aria-pressed'),'true');
  await click('فهرست');assert.ok(document.querySelector('.article-editor__content ul'));
  await click('فهرست');await click('کد');assert.ok(document.querySelector('.article-editor__content pre code'));assert.ok(document.querySelector('select[aria-label="زبان کد"]'));
  await click('کد');await click('جدول');assert.ok(document.querySelector('.article-editor__content table'));assert.equal(document.querySelectorAll('.article-editor__content tr').length,3);
  await click('افزودن سطر');assert.equal(document.querySelectorAll('.article-editor__content tr').length,4);
 }finally{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,80));root.unmount();await new Promise(resolve=>setTimeout(resolve,80))});dom.window.close();for(const key of Object.keys(originals)){if(originals[key])Object.defineProperty(globalThis,key,originals[key]);else delete globalThis[key]}delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
