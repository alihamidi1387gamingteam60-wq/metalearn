import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

const nativeRequire = createRequire(import.meta.url);
function compile(file, mocks) {
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};
  new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:nativeRequire(name),record,record.exports);
  return record.exports;
}

test('server gate grants independent read-only staff pages and still blocks appointment', async () => {
  let permissions=[];const oldFetch=globalThis.fetch;
  function AdminWorkspace(){} function AdminGate(){}
  const adminPageModule=compile('src/app/admin/[[...section]]/page.tsx',{
    'next/headers':{cookies:async()=>({get:()=>undefined})},
    '@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation':{notFound:()=>{throw Error('not found')}},
    '@/features/administration/AdminWorkspace':{AdminWorkspace},
    '@/features/administration/AdminGate':{AdminGate}
  });
  try {
    globalThis.fetch=async url=>String(url).includes('/catalog')?new Response('',{status:403}):Response.json({data:{roles:['user','admin'],adminPermissions:permissions}});
    const page=async (...section)=>adminPageModule.default({params:Promise.resolve({section}),searchParams:Promise.resolve({})});
    assert.equal((await page('comments')).type,AdminGate);await assert.rejects(page('comments','unexpected'),/not found/);assert.equal((await page('notifications')).type,AdminWorkspace);assert.equal((await page('notifications','44444444-4444-4444-8444-444444444444')).props.notificationId,'44444444-4444-4444-8444-444444444444');await assert.rejects(page('notifications','invalid'),/not found/);
    assert.equal((await page('admins')).type,AdminGate);assert.equal((await page('audit')).type,AdminGate);
    assert.equal((await page()).type,AdminWorkspace);assert.equal((await page('users')).props.status,403);assert.equal((await page('users','44444444-4444-4444-8444-444444444444')).type,AdminGate);
    globalThis.fetch=async()=>new Response('',{status:200});assert.equal((await page('comments')).type,AdminWorkspace);globalThis.fetch=async url=>String(url).includes('/catalog')?new Response('',{status:403}):Response.json({data:{roles:['user','admin'],adminPermissions:permissions}});
    permissions=['users:read'];assert.equal((await page('users')).type,AdminWorkspace);assert.equal((await page('users','44444444-4444-4444-8444-444444444444')).type,AdminWorkspace);
    permissions=['admins:read'];assert.equal((await page('admins')).type,AdminWorkspace);assert.equal((await page('admins','44444444-4444-4444-8444-444444444444')).type,AdminWorkspace);assert.equal((await page('audit')).type,AdminGate);
    permissions=['podcasts:approve'];assert.equal((await page('comments')).type,AdminGate);assert.equal((await page('podcasts','detail','11111111-1111-4111-8111-111111111111')).type,AdminWorkspace);assert.equal((await page('podcasts','queue')).type,AdminWorkspace);assert.equal((await page('podcasts')).type,AdminGate);assert.equal((await page('podcasts','all')).type,AdminGate);
    permissions=['podcasts:all:read'];assert.equal((await page('podcasts')).type,AdminGate);
    permissions=['podcasts:update'];assert.equal((await page('comments')).type,AdminWorkspace);assert.equal((await page('comments','44444444-4444-4444-8444-444444444444')).type,AdminWorkspace);permissions=['comments:podcasts:moderate'];assert.equal((await page('comments')).type,AdminWorkspace);assert.equal((await page('comments','44444444-4444-4444-8444-444444444444')).props.commentId,'44444444-4444-4444-8444-444444444444');permissions=['podcasts:update'];assert.equal((await page('podcasts')).type,AdminWorkspace);assert.equal((await page('podcasts','all')).type,AdminWorkspace);assert.equal((await page('podcasts','detail','11111111-1111-4111-8111-111111111111')).type,AdminWorkspace);assert.equal((await page('podcasts','mine')).type,AdminWorkspace);assert.equal((await page('podcasts','upload')).type,AdminWorkspace);assert.equal((await page('podcasts','queue')).type,AdminGate);
    globalThis.fetch=async url=>String(url).includes('/catalog')?new Response('',{status:403}):Response.json({data:{roles:['user','teacher'],adminPermissions:[]}});assert.equal((await page('notifications')).type,AdminGate);
    globalThis.fetch=async url=>String(url).includes('/catalog')?new Response('',{status:403}):Response.json({data:{roles:['user','admin'],adminPermissions:permissions}});
    permissions=['access-audit:read'];assert.equal((await page('audit')).type,AdminWorkspace);assert.equal((await page('audit','44444444-4444-4444-8444-444444444444')).type,AdminWorkspace);assert.equal((await page('admins')).type,AdminGate);assert.equal((await page('candidates')).type,AdminGate);
  } finally {globalThis.fetch=oldFetch;}
});

test('staff administrator list uses restricted endpoint, links to read-only details, and has no management actions', async () => {
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}), originals={};
  for(const name of ['window','document','HTMLElement','CustomEvent']){originals[name]=globalThis[name];globalThis[name]=dom.window[name];}
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const calls=[];const get=async path=>{calls.push(path);return {data:{items:[{userId:'44444444-4444-4444-8444-444444444444',displayName:'Other Admin'}],nextCursor:null}}};
  const mock={
    '@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation':{useRouter:()=>({push(){}})},
    '@/hooks/use-locale':{useLocale:()=>({language:'en'})},
    '@/features/auth/auth-api':{AuthApiError:class extends Error{}},
    '@/components/ui/toast/toast':{showToast(){}},
    '@/components/ui/pagination/CursorPagination':{CursorPagination:()=>null},
    '@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},
    './ConfirmUserAction':{ConfirmUserAction:()=>null},
    './HeaderCount':{HeaderCount:()=>null},
    './AccountRow':{AccountRow:({name,href,actions})=>React.createElement('article',null,React.createElement('a',{href},name),actions)},
    './audit-format':{auditDate:()=>'',auditTitle:()=>''},
    './access-api':{accessGet:get,accessWrite(){throw Error('unexpected write')},getAdminDetail(){throw Error('owner API')},updateAdminPermissions(){throw Error('owner API')},adminChangeError:()=>''}
  };
  const {AdministrationPage}=compile('src/features/administration/AdministrationPage.tsx',mock);
  const root=createRoot(document.getElementById('root'));
  try {
    await act(async()=>{root.render(React.createElement(AdministrationPage,{tab:'admins',staff:true}));await new Promise(resolve=>setTimeout(resolve,0));});
    assert.deepEqual(calls,['staff/admins?limit=7']);assert.equal(document.querySelector('a').getAttribute('href'),'/admin/admins/44444444-4444-4444-8444-444444444444');
    assert.match(document.body.textContent,/Other Admin/);assert.doesNotMatch(document.body.textContent,/Remove admin|Appoint admin|permissions/i);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const name of Object.keys(originals))globalThis[name]=originals[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});
