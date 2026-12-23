import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const compile=path=>ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const engine={exports:{}};new Function('exports','module',compile('src/features/error-game/runner.ts'))(engine.exports,engine);
test('mode changes drawing without resetting or pausing play and works while paused',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};
 for(const key of ['window','document','HTMLElement','localStorage','requestAnimationFrame','cancelAnimationFrame']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 let rectangles=[];const context={fillRect(...args){rectangles.push(args.join(','))},save(){},restore(){},translate(){}};dom.window.HTMLCanvasElement.prototype.getContext=()=>context;
 const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./runner':engine.exports,'./hippo-runner.css':{}};
 const record={exports:{}};new Function('require','module','exports',compile('src/features/error-game/HippoRunner.tsx'))(name=>name in mocks?mocks[name]:require(name),record,record.exports);
 const root=createRoot(document.getElementById('root'));
 try{
  await act(async()=>root.render(React.createElement(record.exports.default)));const mode=document.querySelector('.hippo-runner__mode button');assert.equal(mode.getAttribute('aria-pressed'),'false');assert.match(document.querySelector('.hippo-runner__challenge').textContent,/رسیدن به مرحله ۲۱۹ غیر ممکنه!/);
  const original=rectangles.join('|');rectangles=[];await act(async()=>mode.click());assert.equal(mode.getAttribute('aria-pressed'),'true');assert.notEqual(rectangles.join('|'),original);
  await act(async()=>document.querySelector('.hippo-runner__overlay button').click());assert.equal(document.querySelector('.hippo-runner__overlay'),null);const score=document.querySelector('.hippo-runner__info div').textContent;
  await act(async()=>mode.click());assert.equal(mode.getAttribute('aria-pressed'),'false');assert.equal(document.querySelector('.hippo-runner__overlay'),null);assert.equal(document.querySelector('.hippo-runner__info div').textContent,score);
  await act(async()=>document.querySelector('.hippo-runner__actions button').click());assert.ok(document.querySelector('.hippo-runner__overlay'));rectangles=[];await act(async()=>mode.click());assert.ok(rectangles.length>0);assert.ok(document.querySelector('.hippo-runner__overlay'));
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
