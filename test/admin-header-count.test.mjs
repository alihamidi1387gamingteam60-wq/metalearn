import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';

const require=createRequire(import.meta.url);
test('header counts use scoped endpoints and never display fabricated zero on failure',async()=>{
  const dom=new JSDOM('<div id="root"></div>'),originals={};
  for(const k of ['window','document','HTMLElement']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  let fail=false;const calls=[];
  const mocks={
    '@/hooks/use-locale':{useLocale:()=>({language:'fa'})},
    './admin-api':{adminGet:async path=>{calls.push(path);if(fail)throw Error();return {total:23}}},
    './access-api':{accessGet:async path=>{calls.push(path);if(fail)throw Error();return {data:{total:9}}}}
  };
  const js=ts.transpileModule(readFileSync('src/features/administration/HeaderCount.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));
  try {
    await act(async()=>{root.render(React.createElement(record.exports.HeaderCount,{kind:'users',staff:true}));await new Promise(r=>setTimeout(r,0))});
    assert.deepEqual(calls,['staff/users/count']);assert.match(document.body.textContent,/۲۳/);assert.match(document.body.textContent,/کاربران قابل مشاهده/);
    await act(async()=>{root.render(React.createElement(record.exports.HeaderCount,{kind:'admins',staff:true}));await new Promise(r=>setTimeout(r,0))});
    assert.equal(calls.at(-1),'staff/admins/count');assert.match(document.body.textContent,/۹/);assert.match(document.body.textContent,/سایر ادمین‌ها/);
    fail=true;await act(async()=>{root.render(React.createElement(record.exports.HeaderCount,{kind:'audit',staff:false}));await new Promise(r=>setTimeout(r,0))});
    assert.equal(calls.at(-1),'audit/count');assert.match(document.body.textContent,/—/);assert.doesNotMatch(document.body.textContent,/۰/);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
