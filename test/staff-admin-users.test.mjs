import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

const require=createRequire(import.meta.url);
test('staff user list shows admin role, permits deletion only with both grants and never offers status changes for admin', async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
  for(const name of ['window','document','HTMLElement','MouseEvent','sessionStorage']){originals[name]=globalThis[name];globalThis[name]=dom.window[name]};globalThis.IS_REACT_ACT_ENVIRONMENT=true;dom.window.HTMLElement.prototype.attachEvent=()=>{};dom.window.HTMLElement.prototype.detachEvent=()=>{};
  const mocks={
    '@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})},'@/components/ui/toast/toast':{showToast(){}},
    '@/hooks/use-locale':{useLocale:()=>({language:'en'})},
    './admin-api':{adminGet:async()=>({items:[{id:'other',displayName:'Other Admin',status:'active',isAdmin:true,isOwner:false,isTeacher:false}],nextCursor:null}),adminDelete:async()=>{},adminPut:async()=>{}},
    '@/components/ui/pagination/CursorPagination':{CursorPagination:()=>null},'./access-api':{accessWrite:async()=>{}},
    './AccountRow':{AccountRow:({name,subtitle,actions})=>React.createElement('article',null,name,subtitle,actions)},
    '@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null}
  };
  const js=ts.transpileModule(readFileSync('src/features/administration/UsersPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root')),onInitialSearch=()=>{};
  const render=async permissions=>act(async()=>{root.render(React.createElement(record.exports.UsersPage,{staff:true,staffPermissions:permissions,searchRequest:null,onInitialSearch}));await new Promise(r=>setTimeout(r,0));});
  try{await render(['users:read','admins:read','users:suspend']);assert.match(document.body.textContent,/Other Admin/);assert.match(document.body.textContent,/Admin/);assert.doesNotMatch(document.body.textContent,/Delete permanently|Deactivate/);
    await render(['users:read','users:delete']);assert.doesNotMatch(document.body.textContent,/Delete permanently/);
    await render(['users:read','admins:read','users:delete','users:suspend']);const button=[...document.querySelectorAll('button')].find(el=>el.textContent==='Delete permanently');assert.ok(button);assert.doesNotMatch(document.body.textContent,/Deactivate/);
    await act(async()=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.match(document.querySelector('[role=dialog]').textContent,/Permanently delete administrator account/);assert.match(document.querySelector('[role=dialog]').textContent,/cannot be undone/i);
  } finally{await act(async()=>root.unmount());dom.window.close();for(const name of Object.keys(originals))globalThis[name]=originals[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
