import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(path,mocks={}){const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const mod={exports:{}};new Function('require','module','exports',code)(n=>n in mocks?mocks[n]:require(n),mod,mod.exports);return mod.exports}
test('successful save notice is displayed once on the destination viewport',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.test/admin/articles'}),old={};for(const k of ['window','document','HTMLElement','CustomEvent']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const toast=load('src/components/ui/toast/toast.ts');toast.queueArticleDraftSavedNotice('/admin/users');window.history.pushState({},'', '/admin/users');
 const {ToastViewport}=load('src/components/ui/toast/ToastViewport.tsx',{'./toast':toast,'./ToastItem':{Toast:({message,kind})=>React.createElement('div',{'data-kind':kind},message.fa)},'./toast.css':{}});
 const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(ToastViewport)));assert.equal(document.querySelector('[data-kind=success]').textContent,'پیش‌نویس ذخیره شد.');assert.equal(toast.consumeArticleDraftSavedNotice(),false);assert.match(readFileSync('src/components/ui/toast/toast.css','utf8'),/\.toast-viewport\s*\{[^}]*position:\s*fixed/s)}finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
