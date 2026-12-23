import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('picker loads published-only endpoint and limits selection to four with cancel and save',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
  for(const k of ['window','document','HTMLElement','HTMLDialogElement','MouseEvent']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false};
  const {createRoot}=await import('react-dom/client');const calls=[],saved=[];let cancelled=false,language='en';
  const records=Array.from({length:5},(_,i)=>({id:`id-${i}`,title:`Podcast ${i}`,authorName:'Author'}));
  const mocks={'@/components/ui/pagination/CursorPagination':{CursorPagination:({index,hasNext,busy,onPrevious,onNext})=>index===0&&!hasNext?null:React.createElement('nav',null,React.createElement('button',{disabled:busy||index===0,onClick:onPrevious},'Previous'),React.createElement('button',{disabled:busy||!hasNext,onClick:onNext},'Next'))},'@/hooks/use-locale':{useLocale:()=>({language})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})},'../admin-api':{adminGet:async path=>{calls.push(path);return {items:records,nextCursor:null}}}};
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/RelatedPodcastPicker.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  try {
    await act(async()=>{root.render(React.createElement(record.exports.RelatedPodcastPicker,{selected:[],onCancel:()=>{cancelled=true},onSave:items=>saved.push(items)}));await new Promise(resolve=>setTimeout(resolve,0))});
    assert.deepEqual(calls,['podcasts/related']);assert.equal(document.querySelectorAll('.podcast-picker__item').length,5);
    assert.equal(document.querySelectorAll('.podcast-picker__check').length,0);assert.equal(document.querySelector('.podcast-picker__item').getAttribute('dir'),'ltr');
    const choices=[...document.querySelectorAll('.podcast-picker__item')];for(let i=0;i<4;i++)await click(choices[i]);assert.equal(choices[4].disabled,true);assert.equal(choices[0].getAttribute('aria-pressed'),'true');
    await click(choices[0]);assert.equal(choices[4].disabled,false);await click(choices[4]);await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Save selection'));assert.deepEqual(saved[0].map(i=>i.id),['id-1','id-2','id-3','id-4']);
    await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Cancel'));assert.equal(cancelled,true);
    language='fa';await act(async()=>{root.render(React.createElement(record.exports.RelatedPodcastPicker,{key:'fa',selected:[],onCancel:()=>{},onSave:()=>{}}));await new Promise(resolve=>setTimeout(resolve,0))});assert.equal(document.querySelector('.podcast-picker__item').getAttribute('dir'),'rtl');
    language='en';records.length=0;await act(async()=>{root.render(React.createElement(record.exports.RelatedPodcastPicker,{key:'empty',selected:[],onCancel:()=>{},onSave:()=>{}}));await new Promise(resolve=>setTimeout(resolve,0))});assert.ok(document.querySelector('.podcast-picker__list--empty .podcast-picker__state'));assert.match(document.body.textContent,/No podcasts have been published yet/);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('picker searches published podcasts after debounce and paginates without losing selection',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};for(const k of ['window','document','HTMLElement','HTMLInputElement','HTMLDialogElement','MouseEvent','Event']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false};
 const {createRoot}=await import('react-dom/client'),calls=[],saved=[];let resolveOld;const rows=Array.from({length:9},(_,i)=>({id:`id-${i}`,title:`Podcast ${i}`,authorName:'Author'}));
 const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})},'@/components/ui/pagination/CursorPagination':{CursorPagination:({index,hasNext,busy,onPrevious,onNext})=>index===0&&!hasNext?null:React.createElement('nav',null,React.createElement('button',{disabled:busy||index===0,onClick:onPrevious},'Previous'),React.createElement('button',{disabled:busy||!hasNext,onClick:onNext},'Next'))},'../admin-api':{adminGet:async path=>{calls.push(path);const u=new URL(path,'http://localhost/');if(u.searchParams.get('q')==='old')return new Promise(resolve=>{resolveOld=resolve});if(u.searchParams.has('q'))return {items:[rows[8]],nextCursor:null};return u.searchParams.has('after')?{items:rows.slice(7),nextCursor:null}:{items:rows.slice(0,7),nextCursor:'cursor'}}}};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/RelatedPodcastPicker.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);const root=createRoot(document.getElementById('root'));
 const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));const type=async value=>act(async()=>{const input=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))});
 try{
  await act(async()=>{root.render(React.createElement(record.exports.RelatedPodcastPicker,{selected:[],onCancel:()=>{},onSave:items=>saved.push(items)}));await new Promise(r=>setTimeout(r,15))});
  assert.equal(document.querySelectorAll('.podcast-picker__item').length,7);await click(document.querySelector('.podcast-picker__item'));await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Next'));assert.equal(document.querySelectorAll('.podcast-picker__item').length,2);await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Previous'));assert.equal(document.querySelector('.podcast-picker__item').getAttribute('aria-pressed'),'true');
  await type('pod');assert.equal(calls.length,2);await act(async()=>{await new Promise(r=>setTimeout(r,550))});assert.equal(calls.at(-1),'podcasts/related?q=pod');assert.equal(document.querySelectorAll('.podcast-picker__item').length,1);await click(document.querySelector('.podcast-picker__item'));await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Save selection'));assert.deepEqual(saved[0].map(i=>i.id),['id-0','id-8']);
  await type('pod ');await act(async()=>{await new Promise(r=>setTimeout(r,550))});assert.equal(document.querySelectorAll('.podcast-picker__item').length,1);
  await type('old');await act(async()=>{await new Promise(r=>setTimeout(r,550))});await type('new');await act(async()=>resolveOld({items:[rows[1]],nextCursor:null}));assert.equal(document.querySelectorAll('.podcast-picker__item').length,0);await act(async()=>{await new Promise(r=>setTimeout(r,550))});assert.equal(document.querySelector('.podcast-picker__item strong').textContent,'Podcast 8');
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
