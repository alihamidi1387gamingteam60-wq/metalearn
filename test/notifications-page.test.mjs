import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('notifications page restricts ordinary accounts and paginates targeted messages without leaking on account change',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','Event','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client');let profile={userId:'ordinary',roles:['user']},calls=[],fail=false;
 globalThis.fetch=async url=>{calls.push(String(url));if(fail)return {ok:false,status:403};const second=String(url).includes('after=');return {ok:true,json:async()=>({data:{items:[{id:second?'2':'1',title:second?null:'Notice title',message:second?'Second':'<script>private message</script>',senderName:'Sender',createdAt:'2026-01-01T10:00:00.000000'}],nextCursor:second?null:'cursor',canSend:profile.roles.includes('admin')||profile.roles.includes('owner')}})}};
 class AuthApiError extends Error{constructor(status){super();this.status=status}}
 const mocks={'@/features/auth/auth-ui-context':{useAuthUI:()=>({profile})},'@/features/auth/auth-api':{AuthApiError},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/lib/date/format-stored-date-time':{formatStoredDateTime:()=> 'Date'},'@/components/ui/pagination/CursorPagination':{CursorPagination:({hasNext,onNext,onPrevious,index})=>React.createElement('div',null,React.createElement('button',{onClick:onPrevious,disabled:index===0},'Previous'),React.createElement('button',{onClick:onNext,disabled:!hasNext},'Next'))},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'./NotificationComposer':{NotificationComposer:()=>null},'./notifications.css':{}};
 const js=ts.transpileModule(readFileSync('src/features/notifications/NotificationsPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root')),render=async()=>act(async()=>{root.render(React.createElement(mod.exports.NotificationsPage));await new Promise(resolve=>setTimeout(resolve,0))});
 try{await render();assert.equal(calls.length,0);assert.match(document.body.textContent,/not available/);for(const role of ['admin','teacher','owner']){profile={userId:role,roles:['user',role]};await render();assert.match(document.body.textContent,/private message/);assert.equal(document.querySelector('script'),null);assert.equal(document.querySelectorAll('.notifications-item').length,1);assert.match(document.body.textContent,/Notice title/);assert.equal(!!document.querySelector('.notification-tabs'),role!=='teacher')}
  await act(async()=>[...document.querySelectorAll('button')].find(x=>x.textContent==='Next').click());assert.match(document.body.textContent,/Second/);assert.match(calls.at(-1),/after=cursor/);await act(async()=>[...document.querySelectorAll('button')].find(x=>x.textContent==='Previous').click());assert.match(document.body.textContent,/private message/);
  fail=true;profile={userId:'other',roles:['admin']};await render();assert.doesNotMatch(document.body.textContent,/private message/);assert.match(document.body.textContent,/access.*denied/i);
  profile={userId:'regular2',roles:['user']};const before=calls.length;await render();assert.equal(calls.length,before);assert.doesNotMatch(document.body.textContent,/private message/);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
