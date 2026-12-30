import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url),first='11111111-1111-4111-8111-111111111111',second='22222222-2222-4222-8222-222222222222';
function load(path,mocks={}){const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};new Function('require','module','exports',code)(n=>n in mocks?mocks[n]:require(n),mod,mod.exports);return mod.exports}
test('cleanup tracking survives reload, retries privately and only reports complete jobs',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:`http://localhost/admin/articles?cleanup=${first}`}),originals={};
 for(const k of ['window','document','HTMLElement','sessionStorage','CustomEvent']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 let tick;const origInterval=window.setInterval,origClear=window.clearInterval;window.setInterval=fn=>{tick=fn;return 1};window.clearInterval=()=>{};
 const calls=[],toasts=[],completed=new Set();let failed=true;const tracking=load('src/features/administration/articles/article-cleanup-tracking.ts');
 const {ArticleCleanupMonitor}=load('src/features/administration/articles/ArticleCleanupMonitor.tsx',{'./article-cleanup-tracking':tracking,'../admin-api':{adminGet:async path=>{calls.push(path);if(failed)throw Error('offline');return {cleanupComplete:completed.has(path.split('/').at(-1))}}},'@/components/ui/toast/toast':{showToast:(...args)=>toasts.push(args)}});
 const {createRoot}=await import('react-dom/client');let root=createRoot(document.getElementById('root'));
 try{
  await act(async()=>{root.render(React.createElement(ArticleCleanupMonitor));await new Promise(r=>setTimeout(r,0))});assert.equal(window.location.search,'');assert.deepEqual(tracking.readArticleCleanupJobs(),[first]);assert.equal(toasts.length,0);
  await act(async()=>tracking.trackArticleCleanup(second));assert.deepEqual(tracking.readArticleCleanupJobs(),[first,second]);assert.equal(toasts.length,0);
  await act(async()=>root.unmount());root=createRoot(document.getElementById('root'));failed=false;completed.add(first);
  await act(async()=>{root.render(React.createElement(ArticleCleanupMonitor));await new Promise(r=>setTimeout(r,0))});assert.equal(toasts.length,1);assert.equal(toasts[0][1],'success');assert.deepEqual(tracking.readArticleCleanupJobs(),[second]);assert.equal(document.body.textContent,'');
  completed.add(second);await act(async()=>{tick();await new Promise(r=>setTimeout(r,0))});assert.equal(toasts.length,2);assert.deepEqual(tracking.readArticleCleanupJobs(),[]);await act(async()=>{tick();await new Promise(r=>setTimeout(r,0))});assert.equal(toasts.length,2);assert.ok(calls.length>=3);
 }finally{await act(async()=>root.unmount());window.setInterval=origInterval;window.clearInterval=origClear;dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
