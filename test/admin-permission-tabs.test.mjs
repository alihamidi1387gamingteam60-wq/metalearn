import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

const require = createRequire(import.meta.url);
test('permission tabs follow backend defaults and retain independent edits across groups', async () => {
  const dom = new JSDOM('<div id="root"></div>', {url:'http://localhost'}), originals={};
  for (const name of ['window','document','HTMLElement','MouseEvent','KeyboardEvent']) { originals[name]=globalThis[name];globalThis[name]=dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const saved=[];const catalog=['users:read','admins:read','access-audit:read','wallets:read','courses:approve','comments:podcasts:moderate','users:delete','podcasts:update','podcasts:delete','future:read'];
  const mocks={
    'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},
    '@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation':{useRouter:()=>({push(){}})},
    '@/features/auth/auth-api':{AuthApiError:class extends Error{}},
    '@/components/ui/toast/toast':{showToast(){}},
    '@/hooks/use-locale':{useLocale:()=>({language:'en'})},
    '@/lib/date/format-stored-date-time':{formatStoredDateTime:()=>''},
    './permission-labels':{labelPermission:value=>value},
    './ConfirmUserAction':{ConfirmUserAction:()=>null},
    './access-api':{getAdminDetail:async()=>({userId:'id',displayName:'Admin',permissions:['users:read'],appointedAt:'2026-01-01'}),accessGet:async()=>({data:{permissions:catalog,defaults:['users:read']}}),updateAdminPermissions:async(_admin,draft)=>saved.push([...draft]),adminChangeError:()=>''}
  };
  const js=ts.transpileModule(readFileSync('src/features/administration/AdminDetailPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));const click=async element=>act(async()=>element.dispatchEvent(new MouseEvent('click',{bubbles:true})));const tab=name=>[...document.querySelectorAll('[role=tab]')].find(el=>el.textContent===name);const switches=()=>[...document.querySelectorAll('[role=switch]')];
  try {
    await act(async()=>{root.render(React.createElement(record.exports.AdminDetailPage,{userId:'id'}));await new Promise(resolve=>setTimeout(resolve,0));});
    assert.equal(tab('Default').getAttribute('aria-selected'),'true');assert.equal(switches().length,1);assert.equal(switches()[0].checked,true);
    assert.equal(document.querySelector('button[disabled]').textContent,'Save changes');
    await click(tab('Admin & access'));assert.equal(switches().length,2);await click(switches()[0]);
    await click(tab('Finance'));assert.equal(switches().length,1);await click(switches()[0]);
    await click(tab('Review & approval'));assert.equal(switches().length,2);assert.match(document.querySelector('[role=tabpanel]').textContent,/self-approval is prohibited/);await click(switches()[1]);
    await click(tab('Content'));assert.equal(switches().length,2);assert.match(document.querySelector('[role=tabpanel]').textContent,/manage comments on your own podcasts/);await click(switches()[0]);
    await click(tab('Other'));assert.match(document.querySelector('[role=tabpanel]').textContent,/future:read/);
    await click(tab('Admin & access'));assert.equal(switches()[0].checked,true);assert.equal(switches()[1].checked,false);
    await act(async()=>tab('Admin & access').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true})));assert.equal(document.activeElement,tab('Default'));
    await click([...document.querySelectorAll('button')].find(el=>el.textContent==='Save changes'));assert.deepEqual(saved,[['users:read','admins:read','wallets:read','comments:podcasts:moderate','podcasts:update']]);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const name of Object.keys(originals))globalThis[name]=originals[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});
