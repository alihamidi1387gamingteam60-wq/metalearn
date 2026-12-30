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

test('podcast views show only permitted tabs and use the matching scoped endpoint',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'https://example.test/admin/podcasts/mine'}), originals={};for(const k of ['window','document','HTMLElement']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const oldFetch=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({data:{total:42,hours:1}})});
  const calls=[];let failure=null;let items=[{id:'one',title:'A podcast',authorName:'Author',status:'pending',feedback:null,isEdit:true}];
  class AuthApiError extends Error {constructor(status){super();this.status=status}}
  const mocks={'@/features/auth/auth-api':{AuthApiError},
    'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},
    '@/hooks/use-locale':{useLocale:()=>({language:'en'})},
    '@/components/ui/pagination/CursorPagination':{CursorPagination:()=>null},
    '@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},
    '../admin-api':{adminGet:async path=>{calls.push(path);if(failure)throw failure;if(path==='podcasts/queue/count')return {count:12};return {items,nextCursor:null,totalPublished:42}}},
    '../AdminContentEmpty':{AdminContentEmpty:({title,description,onRetry})=>React.createElement('div',{className:'admin-content-empty',role:onRetry?'alert':undefined},title,description,onRetry&&React.createElement('button',{onClick:onRetry},'Retry'))},'../AdminQueueBadge':{AdminQueueBadge:({count})=>count?React.createElement('span',{className:'admin-queue-count'},count):null},'../AdminContentHeader':{AdminContentHeader:({count,countLabel})=>React.createElement('header',null,count,countLabel)},'../AccountRow':{AccountRow:({name,subtitle,href,actions})=>React.createElement('article',{className:'users-row'},href&&React.createElement('a',{href},name),React.createElement('strong',null,name),subtitle,actions)},
    './PodcastDeleteDialog':{PodcastDeleteDialog:()=>null},
    '@/components/ui/toast/toast':{showToast:()=>{}},
    '@/components/ui/audio-player/AudioPlayer':{AudioPlayer:({src})=>React.createElement('div',{'data-audio-src':src})},
    './PodcastUploadForm':{PodcastUploadForm:()=>React.createElement('div',null,'Upload form')},
    './podcasts.css':{},
    './PodcastNotifications':{PodcastNotifications:()=>null}
  };
  const tabsJs=ts.transpileModule(readFileSync('src/features/administration/AdminContentTabs.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,tabsModule={exports:{}};new Function('require','module','exports',tabsJs)(name=>name in mocks?mocks[name]:require(name),tabsModule,tabsModule.exports);mocks['../AdminContentSearch']=compileSearch();
  mocks['../AdminContentTabs']=tabsModule.exports;
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastsPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));
  try {
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{section:'queue',staffPermissions:['podcasts:approve']}));await new Promise(r=>setTimeout(r,0))});
    assert.deepEqual(calls,['podcasts/queue/count','podcasts/queue']);assert.equal(document.querySelector('.admin-queue-count').textContent,'12');assert.equal(document.querySelectorAll('nav a').length,2);assert.ok(document.querySelector('nav a[href="/admin/podcasts/queue"]'));assert.match(document.body.textContent,/A podcast/);assert.match(document.body.textContent,/Edit request/);assert.equal(document.querySelector('.users-list a').getAttribute('href'),'/admin/podcasts/detail/one?working=1&from=queue');assert.match(document.body.textContent,/42/);assert.match(document.body.textContent,/Published podcasts/);assert.doesNotMatch(document.body.textContent,/Rejection and feedback are not yet available/);
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'upload',section:'upload'}));await new Promise(r=>setTimeout(r,0))});
    assert.deepEqual([...document.querySelectorAll('nav a')].map(a=>a.getAttribute('href')),['/admin/podcasts','/admin/podcasts/mine','/admin/podcasts/upload','/admin/podcasts/queue']);assert.equal(calls.at(-1),'podcasts/queue/count');assert.doesNotMatch(document.body.textContent,/Your submissions|A podcast/);assert.equal(document.querySelectorAll('nav a').length,4);assert.match(document.body.textContent,/Upload form/);assert.match(document.body.textContent,/42/);
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'all',section:'all'}));await new Promise(r=>setTimeout(r,0))});assert.equal(calls.at(-1),'podcasts/all');assert.equal(document.querySelector('nav a[aria-current=page]').getAttribute('href'),'/admin/podcasts');assert.match(document.querySelector('.users-list').textContent,/Delete permanently/);assert.equal(document.querySelector('.users-list a').getAttribute('href'),'/admin/podcasts/detail/one');assert.equal(document.querySelector('.podcast-card'),null);
    items=[{id:'own',title:'Own',authorName:'Me',status:'published',feedback:null,isOwn:true},{id:'other',title:'Other',authorName:'Other',status:'published',feedback:null,isOwn:false}];
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'staff-all',section:'all',staffPermissions:['podcasts:update','podcasts:delete']}));await new Promise(r=>setTimeout(r,0))});
    const rows=[...document.querySelectorAll('.users-row')];assert.equal(rows.length,2);assert.equal(document.querySelector('.podcast-grid'),null);assert.equal(document.querySelectorAll('.users-row a').length,3);assert.ok(rows[0].querySelector('a[href="/admin/podcasts/edit/own"]'));assert.equal(rows[1].querySelector('a[href="/admin/podcasts/edit/other"]'),null);
    assert.doesNotMatch(rows[0].textContent,/Delete permanently/);assert.match(rows[1].textContent,/Delete permanently/);assert.match(rows[0].textContent,/Recorded by: Me/);
    assert.equal(rows[0].querySelector('a').getAttribute('href'),'/admin/podcasts/detail/own');assert.equal(document.querySelector('[data-audio-src]'),null);
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'staff-no-delete',section:'all',staffPermissions:['podcasts:update']}));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelectorAll('.users-action--delete').length,0);
    items=[{id:'one',title:'A podcast',authorName:'Author',status:'pending',feedback:null}];
    for(const [status,text] of [[401,/session has expired/],[403,/server denied access/],[404,/endpoint not found/],[500,/server encountered an error/],[429,/Too many requests; please try again later/]]){
      failure=new AuthApiError(status);await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:`failure-${status}`,section:'all',staffPermissions:['podcasts:update']}));await new Promise(r=>setTimeout(r,0))});assert.match(document.querySelector('[role=alert]').textContent,text);assert.doesNotMatch(document.querySelector('[role=alert]').textContent,new RegExp(String(status)));
    }
    failure=null;items=[{id:'mine',title:'My pending',authorName:'Me',status:'pending',feedback:null,isOwn:true,isEdit:true},{id:'submitted',title:'Submitted edit',authorName:'Other',status:'pending',feedback:null,isOwn:false,isEdit:true}];
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'published-mine',section:'mine'}));await new Promise(r=>setTimeout(r,0))});
    items=[{id:'ownpub',title:'Published',authorName:'Me',status:'published',feedback:null,isOwn:true}];await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'published-mine-again',section:'mine'}));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelector('.users-list a').getAttribute('href'),'/admin/podcasts/detail/ownpub?from=mine');
    items=[{id:'mine',title:'My pending',authorName:'Me',status:'pending',feedback:null,isOwn:true,isEdit:true},{id:'submitted',title:'Submitted edit',authorName:'Other',status:'pending',feedback:null,isOwn:false,isEdit:true}];
    const before=calls.length;
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'staff-upload',section:'upload',staffPermissions:['podcasts:update']}));await new Promise(r=>setTimeout(r,0))});assert.equal(calls.length,before);assert.doesNotMatch(document.body.textContent,/My pending/);
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'staff-mine',section:'mine',staffPermissions:['podcasts:update']}));await new Promise(r=>setTimeout(r,0))});assert.equal(calls.at(-1),'podcasts/mine');
    await act(async()=>{[...document.querySelectorAll('button')].find(b=>b.textContent==='Awaiting review').click();await new Promise(r=>setTimeout(r,0))});assert.equal(calls.at(-1),'podcasts/working');assert.match(document.body.textContent,/My pending/);assert.equal(document.querySelector('.users-list a').getAttribute('href'),'/admin/podcasts/detail/mine?working=1&from=mine');assert.equal(document.querySelectorAll('.users-list button').length,0);assert.match(document.body.textContent,/Edit awaiting review/);assert.ok(document.querySelector('a[href="/admin/podcasts/detail/submitted?working=1&from=mine"]'));assert.equal(window.location.search,'?view=pending');
    await act(async()=>{root.render(React.createElement(record.exports.PodcastsPage,{key:'returned',section:'mine',staffPermissions:[]}));await new Promise(r=>setTimeout(r,0))});await act(async()=>{await new Promise(r=>setTimeout(r,10))});assert.equal(calls.at(-1),'podcasts/working');assert.equal(document.querySelector('[aria-pressed=true]').textContent,'Awaiting review');

  } finally {await act(async()=>root.unmount());dom.window.close();globalThis.fetch=oldFetch;for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
