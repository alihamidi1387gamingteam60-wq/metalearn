import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const tagUtils={};new Function('exports',ts.transpileModule(readFileSync('src/features/administration/tag-utils.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(tagUtils);

test('article creation validates fields and sends an explicitly confirmed submission',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
 for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','HTMLDialogElement','MouseEvent','KeyboardEvent','Event']){originals[key]=globalThis[key];globalThis[key]=dom.window[key]}
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;let revoked=0;URL.createObjectURL=()=> 'blob:cover';URL.revokeObjectURL=()=>revoked++;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};dom.window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
 const {createRoot}=await import('react-dom/client');
 const uploads=[],toasts=[];let onBodyChange;const mocks={'./article-editor-snapshot':{hasArticleContent:(node)=>!!(node.type==='image'||node.text?.trim()||node.content?.some(n=>n.type==='image'||n.content?.some(x=>x.text?.trim())))},'@/components/ui/toast/toast':{showToast:(...args)=>toasts.push(args)},'../tag-utils':tagUtils,'next/dynamic':{__esModule:true,default:()=>({onSnapshotReady,onContentChange})=>{onBodyChange=onContentChange;React.useEffect(()=>{onContentChange(true);onSnapshotReady(()=>({content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]},images:[]}));return()=>onSnapshotReady(null)},[onSnapshotReady,onContentChange]);return null}},'./ArticleLeaveDialog':{ArticleLeaveDialog:({onStay,onSave})=>React.createElement('div',{role:'dialog'},React.createElement('button',{type:'button',onClick:onStay},'stay'),React.createElement('button',{type:'button',onClick:onSave},'save and leave'))},'./ArticleSubmitDialog':{ArticleSubmitDialog:({onConfirm})=>React.createElement('button',{type:'button',onClick:onConfirm},'confirm')},'./article-create-api':{ArticleSubmitError:class ArticleSubmitError extends Error{},submitArticle:async (data,draft)=>{uploads.push({...data,draft});return {id:'id',revisionId:'rev1',status:draft?'draft':'pending'}}},'../admin-api':{adminGet:async()=>({available:true})},'./RelatedArticlePicker':{RelatedArticlePicker:({onCancel,onSave})=>React.createElement('div',{role:'dialog'},React.createElement('button',{type:'button',onClick:()=>onSave([{id:'a',title:'مقاله نمونه',authorName:'نویسنده'}])},'انتخاب'),React.createElement('button',{type:'button',onClick:onCancel},'انصراف'))},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/hooks/use-backdrop-dismiss':{useBackdropDismiss:()=>({})},'../podcasts/podcasts.css':{},'./article-create.css':{}};
 const code=ts.transpileModule(readFileSync('src/features/administration/articles/ArticleCreateForm.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};
 new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);
 const root=createRoot(document.getElementById('root'));
 const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 const input=async(el,value)=>act(async()=>{Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
 const file=async entry=>act(async()=>{const el=document.querySelector('input[type=file]');Object.defineProperty(el,'files',{configurable:true,value:[entry]});el.dispatchEvent(new Event('change',{bubbles:true}))});
 try {
  await act(async()=>root.render(React.createElement(mod.exports.ArticleCreateForm)));
  assert.equal(document.querySelector('.article-create .podcast-notice'),null);assert.ok(document.querySelector('#article-slug-status'));
  await click([...document.querySelectorAll('button')].find(e=>e.textContent==='ذخیرهٔ پیش‌نویس'));assert.equal(uploads[0].draft,true);assert.equal(uploads[0].title,'');assert.equal(toasts.at(-1)[0].fa,'پیش‌نویس ذخیره شد.');
  assert.equal(document.querySelector('input[type=file]').accept,'image/jpeg,image/png,image/webp');
  await file({name:'bad.gif',type:'image/gif',size:1});assert.match(document.body.textContent,/فقط تصویر JPG/);
  await file({name:'large.jpg',type:'image/jpeg',size:10*1024*1024+1});assert.match(document.body.textContent,/حداکثر ۱۰ مگابایت باشد/);
  await file({name:'cover.jpg',type:'image/jpeg',size:10*1024*1024});assert.equal(document.querySelector('.article-create__thumbnail img').getAttribute('src'),'blob:cover');
  await file({name:'other.png',type:'image/png',size:50});assert.equal(revoked,1);
  await click(document.querySelector('.article-create__remove'));assert.equal(revoked,2);assert.equal(document.querySelector('.article-create__thumbnail img'),null);
  assert.equal(document.querySelector('input[placeholder="عنوان مقاله را بنویس"]').maxLength,200);assert.equal(document.querySelector('textarea').maxLength,2000);
  const tag=document.querySelector('[aria-label="تگ جدید مقاله"]');await input(tag,'###برنامه نویسی');assert.equal(tag.value,'###برنامه_نویسی');await click([...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن'));assert.equal(document.querySelectorAll('.podcast-tag').length,1);assert.match(document.querySelector('.podcast-tag').textContent,/#برنامه_نویسی/);
  await input(tag,'#برنامه_نویسی');await click([...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن'));assert.match(document.body.textContent,/قبلاً اضافه شده/);await click(document.querySelector('.podcast-tag button'));assert.equal(document.querySelectorAll('.podcast-tag').length,0);
  const slug=document.querySelector('input[placeholder="my-article-title"]');assert.equal(slug.maxLength,200);
  for(const invalid of ['Hello','hello--world','-hello','hello-','سلام','hello_world']){await input(slug,invalid);assert.equal(slug.getAttribute('aria-invalid'),'true',invalid)}
  await input(slug,'hello world 2');assert.equal(slug.value,'hello-world-2');
  const anchor=document.createElement('a');anchor.href='/admin/users';anchor.textContent='leave';document.body.appendChild(anchor);let leaveEvent;await act(async()=>{leaveEvent=new MouseEvent('click',{bubbles:true,cancelable:true});anchor.dispatchEvent(leaveEvent)});assert.equal(leaveEvent.defaultPrevented,true);assert.ok(document.querySelector('[role=dialog]'));await click([...document.querySelectorAll('[role=dialog] button')].find(el=>el.textContent==='stay'));assert.equal(document.querySelector('[role=dialog]'),null);const unload=new Event('beforeunload',{cancelable:true});window.dispatchEvent(unload);assert.equal(unload.defaultPrevented,true);anchor.remove();
  await input(slug,'hello-world-2');assert.equal(slug.getAttribute('aria-invalid'),'false');await act(async()=>{await new Promise(resolve=>setTimeout(resolve,550))});assert.match(document.body.textContent,/در حال حاضر آزاد است/);
  await click(document.querySelector('.podcast-related-trigger'));assert.ok(document.querySelector('[role=dialog]'));await click([...document.querySelectorAll('[role=dialog] button')].find(e=>e.textContent==='انتخاب'));assert.match(document.body.textContent,/مقاله نمونه/);await click(document.querySelector('.podcast-related-selected button'));assert.doesNotMatch(document.body.textContent,/مقاله نمونه/);
  await input(tag,'تست');await click([...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن'));assert.match(document.querySelector('.podcast-tag').textContent,/#تست/);
  await file({name:'cover.jpg',type:'image/jpeg',size:10});await input(document.querySelector('input[placeholder="عنوان مقاله را بنویس"]'),'عنوان');await input(document.querySelector('textarea'),'توضیح');await input(tag,'');await click(document.querySelector('.podcast-tag button'));assert.equal([...document.querySelectorAll('button')].find(e=>e.textContent==='ارسال برای بررسی').disabled,true);await input(tag,'###تست');await click([...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن'));
  const submit=[...document.querySelectorAll('button')].find(e=>e.textContent==='ارسال برای بررسی');await act(async()=>onBodyChange(false));assert.equal(submit.disabled,true);await act(async()=>onBodyChange(true));assert.equal(submit.disabled,false);await click(submit);await click([...document.querySelectorAll('button')].find(e=>e.textContent==='confirm'));assert.equal(uploads.length,2);assert.equal(uploads[1].slug,'hello-world-2');assert.deepEqual(uploads[1].tags,['#تست']);assert.equal(uploads[1].confirmation,'ارسال برای بررسی');assert.equal(uploads[1].draftId,'id');assert.equal(uploads[1].revisionId,'rev1');assert.equal(toasts.at(-1)[0].fa,'مقاله برای بررسی ارسال شد.');

  const draft={id:'draft',revisionId:'rev',status:'draft',feedback:null,title:'',description:'',slug:'',tags:['legacy','#legacy','نام'],content:{type:'doc'},cover:null,coverUrl:null,files:new Map(),related:[]};
  await act(async()=>root.render(React.createElement(mod.exports.ArticleCreateForm,{key:'legacy',initialDraft:draft})));assert.deepEqual([...document.querySelectorAll('.podcast-tag bdi')].map(e=>e.textContent),['#legacy','#نام']);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(originals))globalThis[key]=originals[key];URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
