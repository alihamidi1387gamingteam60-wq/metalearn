import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('four rows, translated original content and counters animate on visibility',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const k of ['window','document','HTMLElement','IntersectionObserver','requestAnimationFrame','cancelAnimationFrame']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 let observe,frame,disconnected=false;class Observer{constructor(cb){observe=cb}observe(){}disconnect(){disconnected=true}}window.IntersectionObserver=globalThis.IntersectionObserver=Observer;window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});globalThis.requestAnimationFrame=cb=>(frame=cb,1);globalThis.cancelAnimationFrame=()=>{};
 const content=compile('src/features/home-testimonials/content.ts'),{Testimonials}=compile('src/features/home-testimonials/Testimonials.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./content':content,'./testimonials.css':{}}),{createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(Testimonials)));assert.equal(document.querySelectorAll('.home-testimonials__row').length,4);assert.equal(document.querySelectorAll('.home-testimonials__group[aria-hidden="true"]').length,4);assert.equal(new Set(content.testimonials.map(x=>x.fa)).size,content.testimonials.length);assert.ok(content.testimonials.every(x=>x.en&&x.fa));assert.deepEqual([...document.querySelectorAll('.home-testimonials__stat strong')].map(x=>x.textContent),['۰','۰','۰']);await act(async()=>observe([{isIntersecting:true}]));assert.equal(disconnected,true);await act(async()=>frame(100));await act(async()=>frame(1700));assert.deepEqual([...document.querySelectorAll('.home-testimonials__stat strong')].map(x=>x.textContent),['۲۰','۴','۲']);assert.match(readFileSync('src/features/home-testimonials/testimonials.css','utf8'),/prefers-reduced-motion:reduce/)}finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
