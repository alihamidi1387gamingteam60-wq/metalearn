import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createRequire } from 'node:module';

const nativeRequire = createRequire(import.meta.url);
const source = await readFile(new URL('../src/features/auth/components/GuestOnly.tsx', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions:{ jsx:ts.JsxEmit.ReactJSX, module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 } }).outputText;
test('guest guard redirects only authenticated sessions and handles loading and connection failures', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {url:'http://localhost'});
  const names=['window','document','HTMLElement']; const previous=Object.fromEntries(names.map(name=>[name,globalThis[name]]));
  for(const name of names) globalThis[name]=dom.window[name]; globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  let status={isSignedIn:false,sessionStatus:'loading',retrySession(){retries++}}, retries=0; const replacements=[], router={replace(path){replacements.push(path)}};
  const record={exports:{}};
  const require = name => name==='@/lib/navigation/guarded-navigation'?{guardedReplace:(r,h)=>r.replace(h)}:name==='next/navigation'?{useRouter:()=>router}:name==='next/link'?{default:({href,children,...props})=>React.createElement('a',{href,...props},children)}:name==='@/features/auth/auth-ui-context'?{useAuthUI:()=>status}:name==='@/hooks/use-locale'?{useLocale:()=>({language:'fa'})}:nativeRequire(name);
  new Function('require','module','exports',js)(require,record,record.exports);
  const {GuestOnly}=record.exports, root=createRoot(document.getElementById('root'));
  const render=()=>React.createElement(GuestOnly,null,React.createElement('form',{'data-guest-form':''}));
  try {
    await act(async()=>root.render(render()));
    assert.equal(document.querySelector('[data-guest-form]'),null); assert.deepEqual(replacements,[]); assert.ok(document.querySelector('[role=status]'));
    status={...status,sessionStatus:'error'}; await act(async()=>root.render(render()));
    assert.equal(document.querySelector('[data-guest-form]'),null); assert.deepEqual(replacements,[]); assert.ok(document.querySelector('[role=alert]'));
    await act(async()=>document.querySelector('button').click()); assert.equal(retries,1);
    status={...status,sessionStatus:'ready'}; await act(async()=>root.render(render())); assert.ok(document.querySelector('[data-guest-form]')); assert.deepEqual(replacements,[]);
    status={...status,isSignedIn:true}; await act(async()=>root.render(render())); assert.equal(document.querySelector('[data-guest-form]'),null); assert.deepEqual(replacements,['/']);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const name of names)globalThis[name]=previous[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});

test('standalone and intercepted guest routes are guarded while email verification stays accessible', async () => {
  for (const route of ['login','register','forgot-password','reset-password']) for (const prefix of ['../src/app/','../src/app/@modal/(.)']) {
    const content=await readFile(new URL(`${prefix}${route}/page.tsx`,import.meta.url),'utf8'); assert.match(content, /<GuestOnly>/, `${prefix}${route}`);
  }
  for (const prefix of ['../src/app/','../src/app/@modal/(.)']) {
    const content=await readFile(new URL(`${prefix}verify-email/page.tsx`,import.meta.url),'utf8'); assert.doesNotMatch(content, /<GuestOnly>/);
  }
});
