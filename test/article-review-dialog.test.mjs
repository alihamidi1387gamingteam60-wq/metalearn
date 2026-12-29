import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('review displays submission metadata and requires confirmation before decision',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','HTMLDialogElement','MouseEvent','Event']){originals[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
 const calls=[];let completed=0;const mocks={'next/dynamic':{__esModule:true,default:()=>()=>React.createElement('div',null,'body')},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})},'./article-review.css':{},'../admin-api':{adminGet:async()=>({id:'article',revisionId:'rev',title:'Title',description:'Description',slug:'article-slug',authorName:'Author',coverId:'cover',tags:['tag'],related:[{id:'related',title:'Related',authorName:'Other'}],content:{type:'doc'}}),adminPost:async(...args)=>{calls.push(args)}}};
 const code=ts.transpileModule(readFileSync('src/features/administration/articles/ArticleReviewDialog.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);
 const {createRoot}=await import('react-dom/client');const root=createRoot(document.getElementById('root'));const click=async element=>act(async()=>element.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 try{await act(async()=>root.render(React.createElement(mod.exports.ArticleReviewDialog,{id:'article',fa:true,onClose:()=>{},onComplete:()=>completed++})));
  assert.match(document.body.textContent,/article-slug/);assert.match(document.body.textContent,/Related/);assert.match(document.body.textContent,/Author/);assert.equal(document.querySelector('img').getAttribute('src'),'/api/v1/admin/articles/media/cover');
  await click([...document.querySelectorAll('button')].find(e=>e.textContent==='تأیید و انتشار'));const confirm=[...document.querySelectorAll('button')].find(e=>e.textContent==='ثبت');assert.equal(confirm.disabled,true);
  await act(async()=>{const input=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'تایید نهایی');input.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(confirm.disabled,false);await click(confirm);
  assert.equal(completed,1);assert.equal(calls.length,1);assert.deepEqual(calls[0],['articles/review/article/approve',{revisionId:'rev',reason:'',confirmation:'تایید نهایی'}]);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(originals))globalThis[key]=originals[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
