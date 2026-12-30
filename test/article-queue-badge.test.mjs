import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('article queue badge only loads for reviewers and refreshes when focus returns',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.test/admin/articles'}),originals={};for(const k of ['window','document','HTMLElement']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 let count=12,fail=false;const calls=[];
 const mocks={'../admin-api':{adminGet:async path=>{calls.push(path);if(path==='articles/queue/count'){if(fail)throw Error('unavailable');return {count}}return {total:4}}},'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'./ArticleDrafts':{ArticleDrafts:()=>null},'./ArticleCreateForm':{ArticleCreateForm:()=>null},'./PublishedArticlesList':{PublishedArticlesList:({section})=>React.createElement('div',{'data-section':section})},'./article-create.css':{}};
 for(const name of ['AdminContentEmpty','AdminContentHeader','AdminContentTabs','AdminQueueBadge'])mocks[`../${name}`]=compile(`src/features/administration/${name}.tsx`,mocks);
 const {ArticlesPage}=compile('src/features/administration/articles/ArticlesPage.tsx',mocks),root=createRoot(document.getElementById('root'));
 try{
  await act(async()=>{root.render(React.createElement(ArticlesPage,{section:'mine',staffPermissions:['articles:update']}));await new Promise(r=>setTimeout(r,0))});assert.equal(calls.includes('articles/queue/count'),false);assert.equal(document.querySelector('a[href="/admin/articles/queue"]'),null);
  await act(async()=>{root.render(React.createElement(ArticlesPage,{key:'reviewer',section:'queue',staffPermissions:['articles:approve']}));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.admin-queue-count').textContent,'12');assert.equal(document.querySelector('.admin-queue-count').getAttribute('aria-label'),'12 articles awaiting review');assert.equal(document.querySelector('[data-section]').dataset.section,'queue');
  count=3;await act(async()=>{window.dispatchEvent(new window.Event('focus'));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.admin-queue-count').textContent,'3');
  count=0;await act(async()=>{window.dispatchEvent(new window.Event('focus'));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.admin-queue-count'),null);
  fail=true;await act(async()=>{window.dispatchEvent(new window.Event('focus'));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.admin-queue-count'),null);
  await act(async()=>{root.render(React.createElement(ArticlesPage,{key:'owner',section:'mine',initialMineView:'pending'}));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('[data-section]').dataset.section,'my-queue');
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
