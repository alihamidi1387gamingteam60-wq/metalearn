import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('latest metacasts show public records, empty and retry states, and unavailable detail buttons without audio',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const id='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';let data=[{id,title:'اول',authorName:'نویسنده'},{id:id2,title:'دوم',authorName:'مدرس'},...Array.from({length:6},(_,i)=>({id:`33333333-3333-4333-8333-${String(i).padStart(12,'0')}`,title:`متاکست ${i}`,authorName:'مدرس'}))],fail=false,calls=0;
 globalThis.fetch=async(url,options)=>{assert.equal(url,'/api/v1/podcasts/latest');assert.equal(options.credentials,'omit');calls++;return {ok:!fail,json:async()=>({data})}};
 const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./latest-podcasts.css':{}},js=ts.transpileModule(readFileSync('src/features/home-podcasts/LatestPodcasts.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(mod.exports.LatestPodcasts));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelectorAll('.latest-podcasts__card').length,8);assert.equal(document.querySelector('img').getAttribute('src'),`/api/v1/podcasts/${id}/cover`);const button=document.querySelector('.latest-podcasts__listen');assert.equal(button.getAttribute('aria-disabled'),'true');assert.equal(button.textContent,'گوش دادن');assert.match(document.getElementById(button.getAttribute('aria-describedby')).textContent,/هنوز آماده نیست/);const before=calls;await act(async()=>button.click());assert.equal(button.textContent,'گوش دادن');assert.equal(document.querySelector('audio'),null);assert.equal(calls,before);assert.equal(window.location.pathname,'/');
  fail=true;await act(async()=>{root.unmount()});const root2=createRoot(document.getElementById('root'));try{await act(async()=>{root2.render(React.createElement(mod.exports.LatestPodcasts));await new Promise(r=>setTimeout(r,0))});assert.match(document.body.textContent,/دریافت متاکست‌ها ممکن نشد/);fail=false;data=[];await act(async()=>{document.querySelector('[role=alert] button').click();await new Promise(r=>setTimeout(r,0))});assert.match(document.body.textContent,/هنوز متاکستی منتشر نشده/);assert.ok(calls>=3)}finally{await act(async()=>root2.unmount())}
 }finally{dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
