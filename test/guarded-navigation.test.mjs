import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {JSDOM} from 'jsdom';import ts from 'typescript';
test('guarded programmatic navigation can be deferred and resumed with the original operation',()=>{
 const dom=new JSDOM('',{url:'https://example.test/admin/articles/upload'}),old=globalThis.window,oldEvent=globalThis.CustomEvent;globalThis.window=dom.window;globalThis.CustomEvent=dom.window.CustomEvent;
 try{const js=ts.transpileModule(readFileSync('src/lib/navigation/guarded-navigation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('module','exports',js)(mod,mod.exports);const calls=[],router={push:x=>calls.push(['push',x]),replace:x=>calls.push(['replace',x])};let pending;
  const listener=e=>{e.preventDefault();pending=e.detail.proceed};window.addEventListener('metalearn:before-navigation',listener);mod.exports.guardedPush(router,'/admin/users');assert.deepEqual(calls,[]);pending();assert.deepEqual(calls,[['push','/admin/users']]);window.removeEventListener('metalearn:before-navigation',listener);mod.exports.guardedReplace(router,'/admin/articles');assert.deepEqual(calls.at(-1),['replace','/admin/articles']);
 }finally{dom.window.close();globalThis.window=old;globalThis.CustomEvent=oldEvent}
});
