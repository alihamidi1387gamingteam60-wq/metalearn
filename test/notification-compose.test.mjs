import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('broadcast composer confirms, sends once with CSRF, handles denial and preserves the form',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Event','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client');let calls=[],result=403,sent=0;
 globalThis.fetch=async(url,options)=>{calls.push([url,options]);return String(url).endsWith('/csrf')?{ok:true,json:async()=>({data:{csrfToken:'a'.repeat(43)}})}:{ok:result===201,status:result}};
 class AuthApiError extends Error {constructor(status){super();this.status=status}}
 const apiCode=ts.transpileModule(readFileSync('src/features/notifications/notification-api.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,api={exports:{}};new Function('require','module','exports',apiCode)(name=>name==='@/features/auth/auth-api'?{AuthApiError}:require(name),api,api.exports);
 const mocks={'./notification-api':api.exports,'@/features/auth/auth-api':{AuthApiError},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/components/ui/toast/toast':{showToast(){}}};
 const js=ts.transpileModule(readFileSync('src/features/notifications/NotificationComposer.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 const input=async(element,value)=>act(async()=>{Object.getOwnPropertyDescriptor(element.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}))});
 try{await act(async()=>root.render(React.createElement(mod.exports.NotificationComposer,{onSent:()=>sent++})));assert.ok(document.querySelector('button[type=submit]').disabled);await input(document.querySelector('input'),' Broadcast title ');await input(document.querySelector('textarea'),' The message ');assert.equal(document.querySelector('button[type=submit]').disabled,false);
  await act(async()=>document.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));assert.match(document.body.textContent,/visible to all eligible recipients/);
  await act(async()=>[...document.querySelectorAll('button')].find(x=>x.textContent==='Confirm and send').click());assert.match(document.querySelector('[role=alert]').textContent,/permission was denied/i);assert.equal(document.querySelector('input').value,' Broadcast title ');assert.equal(sent,0);
  result=201;await act(async()=>document.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));await act(async()=>{const confirm=[...document.querySelectorAll('button')].find(x=>x.textContent==='Confirm and send');confirm.click();confirm.click()});assert.equal(sent,1);const posts=calls.filter(([url,options])=>url==='/api/v1/notifications'&&options.method==='POST');assert.equal(posts.length,2);assert.deepEqual(JSON.parse(posts.at(-1)[1].body),{title:'Broadcast title',message:'The message'});assert.equal(posts.at(-1)[1].headers['X-CSRF-Token'],'a'.repeat(43));
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
