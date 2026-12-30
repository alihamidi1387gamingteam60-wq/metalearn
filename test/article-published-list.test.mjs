import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('published article list reads data, searches, paginates and links to shared details',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
 for(const k of ['window','document','HTMLElement','HTMLInputElement','MouseEvent','Event']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client'),calls=[],counts=[];let fail=false;
 class AuthApiError extends Error{constructor(status){super();this.status=status}}
 const mocks={'next/navigation':{useSearchParams:()=>({get:()=>null})},'@/components/ui/toast/toast':{showToast(){}},'./ArticleDeleteDialog':{ArticleDeleteDialog:()=>null},'./ArticleReviewDialog':{ArticleReviewDialog:()=>null},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/features/auth/auth-api':{AuthApiError},
  '@/components/ui/pagination/CursorPagination':{CursorPagination:({index,hasNext,onPrevious,onNext})=>React.createElement('nav',null,React.createElement('button',{disabled:index===0,onClick:onPrevious},'Previous'),React.createElement('button',{disabled:!hasNext,onClick:onNext},'Next'))},
  '../AdminContentSearch':{AdminContentSearch:({id,value,onChange})=>React.createElement('input',{id,value,onChange:e=>onChange(e.target.value)})},
  '../AdminContentEmpty':{AdminContentEmpty:({title,description,onRetry})=>React.createElement('div',{role:onRetry?'alert':undefined},title,description,onRetry&&React.createElement('button',{onClick:onRetry},'Retry'))},
  '../AccountRow':{AccountRow:({name,subtitle,href})=>React.createElement('article',null,href?React.createElement('a',{href},name):name,subtitle)},
  '../admin-api':{adminGet:async path=>{calls.push(path);if(fail)throw new AuthApiError(403);if(path.includes('q=none'))return {items:[],nextCursor:null,totalPublished:2};if(path.includes('after='))return {items:[{id:'b',title:'Second',authorName:'Author B',isOwn:false}],nextCursor:null,totalPublished:2};return {items:[{id:'a',title:'First',authorName:'Author A',isOwn:true}],nextCursor:'cursor',totalPublished:2}}}};
 const code=ts.transpileModule(readFileSync('src/features/administration/articles/PublishedArticlesList.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);
 const root=createRoot(document.getElementById('root')),onCount=value=>counts.push(value);
 const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 const input=async(value)=>act(async()=>{const el=document.querySelector('#article-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
 try{
  await act(async()=>{root.render(React.createElement(mod.exports.PublishedArticlesList,{section:'all',onCount}));await new Promise(r=>setTimeout(r,5))});
  assert.equal(calls[0],'articles/list/all');assert.match(document.body.textContent,/First/);assert.equal(document.querySelector('article a').getAttribute('href'),'/admin/articles/detail/a?from=all');
  await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Next'));assert.match(document.body.textContent,/Second/);assert.match(calls.at(-1),/after=cursor/);
  await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Previous'));assert.match(document.body.textContent,/First/);
  await input('none');await act(async()=>{await new Promise(r=>setTimeout(r,550))});assert.equal(calls.at(-1),'articles/list/all?q=none');assert.match(document.body.textContent,/No articles found/);
  fail=true;await input('error');await act(async()=>{await new Promise(r=>setTimeout(r,550))});assert.match(document.body.textContent,/do not have access/);
  fail=false;await act(async()=>{root.render(React.createElement(mod.exports.PublishedArticlesList,{key:'mine',section:'mine',onCount}));await new Promise(r=>setTimeout(r,5))});assert.equal(calls.at(-1),'articles/list/mine');assert.equal(document.querySelector('#article-search'),null);
  await act(async()=>{root.render(React.createElement(mod.exports.PublishedArticlesList,{key:'my-queue',section:'my-queue',onCount}));await new Promise(r=>setTimeout(r,5))});assert.equal(calls.at(-1),'articles/my-queue');assert.match(document.body.textContent,/Awaiting review/);assert.doesNotMatch(document.body.textContent,/Submissions you authored or submitted/);
  await act(async()=>{root.render(React.createElement(mod.exports.PublishedArticlesList,{key:'queue',section:'queue',onCount}));await new Promise(r=>setTimeout(r,5))});assert.equal(calls.at(-1),'articles/queue');assert.match(document.body.textContent,/Awaiting review/);assert.match(document.body.textContent,/Your submission; view only/);assert.doesNotMatch(document.body.textContent,/Only submissions you can review/);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
