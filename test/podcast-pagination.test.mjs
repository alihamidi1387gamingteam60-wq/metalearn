import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compileSearch(){const js=ts.transpileModule(readFileSync('src/features/administration/AdminContentSearch.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(require,mod,mod.exports);return mod.exports}

function compile(path,mocks){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);return record.exports}
test('all, mine, review queue and staff submissions use seven-item cursor pages',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'https://example.test/admin/podcasts/mine'}),old={};for(const k of ['window','document','HTMLElement','MouseEvent']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const locale={'@/hooks/use-locale':{useLocale:()=>({language:'en'})}},CursorPagination=compile('src/components/ui/pagination/CursorPagination.tsx',locale).CursorPagination;const calls=[];
  const mocks={'@/features/auth/auth-api':{AuthApiError:class AuthApiError extends Error {}},...locale,'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'@/components/ui/pagination/CursorPagination':{CursorPagination},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'../AdminContentEmpty':{AdminContentEmpty:()=>null},'../AdminQueueBadge':{AdminQueueBadge:()=>null},'../AdminContentHeader':{AdminContentHeader:({count,countLabel})=>React.createElement('header',null,count,countLabel)},'../AccountRow':{AccountRow:({name})=>React.createElement('article',null,name)},'./PodcastDeleteDialog':{PodcastDeleteDialog:()=>null},'@/components/ui/toast/toast':{showToast(){}},'./PodcastUploadForm':{PodcastUploadForm:()=>null},'./PodcastNotifications':{PodcastNotifications:()=>null},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:()=>null},'./podcasts.css':{},'../admin-api':{adminGet:async path=>{calls.push(path);const next=path.includes('?after=');return {items:Array.from({length:next?1:7},(_,i)=>({id:next?'8':String(i+1),title:`Podcast ${next?8:i+1}`,status:'pending',authorName:'Author',feedback:null})),nextCursor:next?null:'cursor-7',totalPublished:8}}}};
  mocks['../AdminContentSearch']=compileSearch();
  mocks['../AdminContentTabs']=compile('src/features/administration/AdminContentTabs.tsx',mocks);
  const Page=compile('src/features/administration/podcasts/PodcastsPage.tsx',mocks).PodcastsPage,root=createRoot(document.getElementById('root'));
  const click=async text=>act(async()=>{[...document.querySelectorAll('button')].find(b=>b.textContent===text).dispatchEvent(new MouseEvent('click',{bubbles:true}));await new Promise(r=>setTimeout(r,0))});
  try{for(const [section,permissions,view] of [['all',undefined,'all'],['mine',undefined,'mine'],['queue',undefined,'queue'],['mine',['podcasts:update'],'working']]){
    await act(async()=>{root.render(React.createElement(Page,{key:view,section,staffPermissions:permissions}));await new Promise(r=>setTimeout(r,0))});if(view==='working')await click('Awaiting review');assert.equal(calls.at(-1),`podcasts/${view}`);if(section==='all'){assert.equal(document.querySelector('#podcast-search').getAttribute('aria-label'),'Search podcasts');assert.equal(document.querySelector('.admin-content-search label'),null)}assert.match(document.body.textContent,/Page 1/);assert.match(document.body.textContent,/Podcast 7/);assert.doesNotMatch(document.body.textContent,/Podcast 8/);
    await click('Next');assert.equal(calls.at(-1),`podcasts/${view}?after=cursor-7`);assert.match(document.body.textContent,/Page 2/);assert.match(document.body.textContent,/Podcast 8/);assert.doesNotMatch(document.body.textContent,/Podcast 7/);
    const count=calls.length;await click('Previous');assert.equal(calls.length,count);assert.match(document.body.textContent,/Page 1/);
  }}finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
