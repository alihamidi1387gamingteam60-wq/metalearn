import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const nativeRequire = createRequire(import.meta.url);

test('404 intro keeps game unmounted until play and preserves home navigation', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  const original = {};
  for (const name of ['window', 'document', 'HTMLElement', 'CustomEvent']) { original[name] = globalThis[name]; globalThis[name] = dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const events = [];
  document.addEventListener('error-screen-change', event => events.push(event.detail));
  const code = ts.transpileModule(readFileSync('src/features/error-game/FullScreenError.tsx', 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
  const record = { exports: {} };
  const load = name => name === '@/hooks/use-locale' ? { useLocale: () => ({ language: 'en' }) } : name === './ErrorGame' ? { ErrorGame: props => React.createElement('div', { 'data-game': String(props.autoStart), 'data-kind': props.game }) } : name.endsWith('.css') ? {} : nativeRequire(name);
  new Function('require', 'module', 'exports', code)(load, record, record.exports);
  const root = createRoot(document.getElementById('root'));
  try {
    const props = { code: '404', title: 'Page not found', description: 'Missing', action: React.createElement('a', { href: '/', className: 'full-screen-error__action' }, 'Home'), intro: { playLabel: 'Play?' } };
    await act(async () => root.render(React.createElement(record.exports.FullScreenError, props)));
    const dialog = document.querySelector('[role="dialog"]');
    assert.ok(dialog); assert.equal(dialog.getAttribute('aria-modal'), 'true');
    assert.equal(dialog.querySelector('a').getAttribute('href'), '/');
    assert.equal(document.querySelector('.full-screen-error__message').hasAttribute('inert'), true);
    assert.equal(document.querySelector('[data-game]'), null);
    await act(async () => dialog.querySelector('button').click());
    const chooseDialog = document.querySelector('[role="dialog"]');
    assert.ok(chooseDialog); assert.match(chooseDialog.textContent, /Choose a game/);
    assert.equal(document.querySelector('[data-game]'), null);
    assert.equal(chooseDialog.querySelectorAll('.full-screen-error__thumbnail').length, 4);
    await act(async () => chooseDialog.querySelector('.full-screen-error__back').click());
    assert.match(document.querySelector('[role="dialog"]').textContent, /Page not found/);
    await act(async () => document.querySelector('.full-screen-error__play').click());
    const choices = document.querySelectorAll('.full-screen-error__choice');
    await act(async () => choices[1].click());
    assert.equal(document.querySelector('[role="dialog"]'), null);
    assert.equal(document.querySelector('[data-game]').dataset.game, 'true');
    assert.equal(document.querySelector('[data-game]').dataset.kind, 'shooter');
    assert.equal(document.querySelector('select'), null);
    assert.equal(document.querySelector('.full-screen-error__message').hasAttribute('inert'), false);
  } finally {
    await act(async () => root.unmount());
    assert.deepEqual(events, [true, false]);
    dom.window.close();
    for (const name of Object.keys(original)) globalThis[name] = original[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});


test('offline chooser offers hippo alongside both existing games', async () => {
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),original={};for(const key of ['window','document','HTMLElement','CustomEvent']){original[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const code=ts.transpileModule(readFileSync('src/features/error-game/FullScreenError.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
 const record={exports:{}};const load=name=>name==='@/hooks/use-locale'?{useLocale:()=>({language:'en'})}:name==='./ErrorGame'?{ErrorGame:props=>React.createElement('div',{'data-kind':props.game})}:name.endsWith('.css')?{}:nativeRequire(name);new Function('require','module','exports',code)(load,record,record.exports);
 const root=createRoot(document.getElementById('root'));try{
  await act(async()=>root.render(React.createElement(record.exports.FullScreenError,{code:'',title:'Offline',description:'Waiting',action:null,intro:{playLabel:'',chooseDirect:true}})));
  assert.equal(document.querySelectorAll('.full-screen-error__choice').length,4);assert.match(document.querySelector('[role=dialog]').textContent,/Hippo rider/);
  await act(async()=>document.querySelectorAll('.full-screen-error__choice')[2].click());assert.equal(document.querySelector('[data-kind]').dataset.kind,'hippo');assert.equal(document.querySelector('select'),null);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(original))globalThis[key]=original[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('404 invitation uses the game room wording in both languages', () => {
 const source=readFileSync('src/app/not-found.tsx','utf8');
 assert.match(source,/بریم گیم نت؟/);
 assert.match(source,/Ready for the game room\?/);
});


test('offline and 404 chooser connect the fourth option to fantasy flight', async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),original={};for(const key of ['window','document','HTMLElement','CustomEvent']){original[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const code=ts.transpileModule(readFileSync('src/features/error-game/FullScreenError.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};
 const load=name=>name==='@/hooks/use-locale'?{useLocale:()=>({language:'en'})}:name==='./ErrorGame'?{ErrorGame:props=>React.createElement('div',{'data-kind':props.game})}:name.endsWith('.css')?{}:nativeRequire(name);new Function('require','module','exports',code)(load,record,record.exports);
 const root=createRoot(document.getElementById('root'));try{for(const direct of [false,true]){
 await act(async()=>root.render(React.createElement(record.exports.FullScreenError,{key:String(direct),code:'404',title:'Unavailable',description:'Wait',action:null,intro:{playLabel:'Play',chooseDirect:direct}})));
 if(!direct)await act(async()=>document.querySelector('.full-screen-error__play').click());const choices=document.querySelectorAll('.full-screen-error__choice');assert.equal(choices.length,4);assert.match(choices[3].textContent,/A hero’s flight/);await act(async()=>choices[3].click());assert.equal(document.querySelector('[data-kind]').dataset.kind,'flying');}
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(original))globalThis[key]=original[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('403 uses the shared direct chooser with a dashboard exit; failures and sign-in are not presented as forbidden', async () => {
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}), original={};
 for(const key of ['window','document','HTMLElement','CustomEvent']){original[key]=globalThis[key];globalThis[key]=dom.window[key]}
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const compile=(file,mocks)=>{const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:nativeRequire(name),record,record.exports);return record.exports};
 const locale={'useLocale':()=>({language:'fa'})};
 const {FullScreenError}=compile('src/features/error-game/FullScreenError.tsx',{'@/hooks/use-locale':locale,'./ErrorGame':{ErrorGame:props=>React.createElement('div',{'data-kind':props.game})}});
 const Link=({href,children,...props})=>React.createElement('a',{href,...props},children);
 const {ForbiddenScreen}=compile('src/features/error-game/ForbiddenScreen.tsx',{'next/link':{default:Link},'@/hooks/use-locale':locale,'./FullScreenError':{FullScreenError}});
 const {AdminGate}=compile('src/features/administration/AdminGate.tsx',{'next/link':{default:Link},'next/navigation':{useRouter:()=>({refresh(){}})},'@/features/auth/auth-api':{currentUser:async()=>null},'@/hooks/use-locale':locale,'@/features/error-game/ForbiddenScreen':{ForbiddenScreen}});
 const root=createRoot(document.getElementById('root'));
 try {
  await act(async()=>root.render(React.createElement(AdminGate,{status:403})));
  const dialog=document.querySelector('[role=dialog]');assert.match(dialog.textContent,/اینجا مناسب تو نیست، برو بازیت رو انجام بده/);assert.match(dialog.textContent,/مجوز لازم را نداری/);
  assert.equal(dialog.querySelectorAll('.full-screen-error__choice').length,4);assert.equal(dialog.querySelector('a').getAttribute('href'),'/dashboard');assert.equal(document.querySelector('[data-kind]'),null);
  await act(async()=>dialog.querySelectorAll('.full-screen-error__choice')[3].click());assert.equal(document.querySelector('[data-kind]').dataset.kind,'flying');assert.equal(document.querySelector('[role=dialog]'),null);
  await act(async()=>root.render(React.createElement(AdminGate,{key:'error',status:503})));assert.equal(document.querySelector('[role=dialog]'),null);assert.match(document.body.textContent,/بررسی دسترسی ممکن نشد/);
  await act(async()=>root.render(React.createElement(AdminGate,{key:'login',status:401})));assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(document.querySelector('a').getAttribute('href'),'/login');
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(original))globalThis[key]=original[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
