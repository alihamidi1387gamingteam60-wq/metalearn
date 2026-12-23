import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

const require=createRequire(import.meta.url);
test('user sessions render without IP, protect current session, and require confirmation before revocation',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),saved={};for(const name of ['window','document','HTMLElement','MouseEvent']){saved[name]=globalThis[name];globalThis[name]=dom.window[name]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const writes=[],calls=[];let rows=[{id:'one',userAgent:'Browser',lastRefreshAt:'2026-01-01T00:00:00.000Z',current:true},{id:'two',userAgent:null,lastRefreshAt:'2026-01-01T00:00:00.000Z',current:false}];
  const mocks={'@/features/auth/auth-api':{AuthApiError:class extends Error{}},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/components/ui/toast/toast':{showToast(){}},'@/components/ui/pagination/CursorPagination':{CursorPagination:()=>null},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'@/features/dashboard/session-display':{deviceName:a=>a??'Unknown device',formattedDate:()=> 'Date'},'./admin-api':{adminGet:async path=>{calls.push(path);return {items:rows,nextCursor:null}},adminDelete:async(path,body)=>{writes.push([path,body]);rows=rows.filter(x=>x.id!=='two')}},'./ConfirmUserAction':{ConfirmUserAction:({onConfirm,onCancel})=>React.createElement('div',{role:'dialog'},React.createElement('button',{onClick:onCancel},'Cancel'),React.createElement('button',{onClick:onConfirm},'Confirm'))}};
  const js=ts.transpileModule(readFileSync('src/features/administration/UserSessions.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,record={exports:{}};
  new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));
  try{await act(async()=>{root.render(React.createElement(record.exports.UserSessions,{userId:'target',userName:'Alice',staff:true}));await new Promise(r=>setTimeout(r,0))});assert.deepEqual(calls,['staff/users/target/sessions']);assert.match(document.body.textContent,/Your current session/);assert.doesNotMatch(document.body.textContent,/IP address/i);
    const items=[...document.querySelectorAll('li')];assert.equal(items[0].querySelector('button'),null);assert.ok(items[1].querySelector('button'));await act(async()=>items[1].querySelector('button').dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(writes.length,0);
    await act(async()=>{[...document.querySelectorAll('[role=dialog] button')].find(x=>x.textContent==='Confirm').click();await new Promise(r=>setTimeout(r,0))});assert.deepEqual(writes,[['staff/users/target/sessions/two',{confirmName:'Alice'}]]);assert.equal(document.querySelectorAll('li').length,1);
  }finally{await act(async()=>root.unmount());dom.window.close();for(const name of Object.keys(saved))globalThis[name]=saved[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
