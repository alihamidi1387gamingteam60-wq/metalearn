import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
let auth={isSignedIn:true,sessionStatus:'ready'},toasts=[];
const mocks={'./CommentList':{CommentList:()=>null},'@/features/auth/auth-ui-context':{useAuthUI:()=>auth},'@/components/ui/toast/toast':{showToast:(...args)=>toasts.push(args)}};

test('shared comment presentation accepts domain copy and truthfully indicates unavailable functionality',()=>{
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentsSection.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:require(name),mod,mod.exports);
 for(const [fa,copy] of [[true,'اولین نظر دهنده پادکست باش!'],[false,'Be the first to comment on this article!']]){
  const dom=new JSDOM(renderToStaticMarkup(React.createElement(mod.exports.CommentsSection,{fa,firstMessage:copy}))),doc=dom.window.document,section=doc.querySelector('section'),button=doc.querySelector('button');
  assert.equal(section.dir,fa?'rtl':'ltr');assert.equal(doc.getElementById(section.getAttribute('aria-labelledby')).tagName,'H2');assert.equal(button.disabled,false);assert.equal(button.getAttribute('aria-expanded'),'false');assert.match(section.textContent,fa?/هنوز فعال نشده/:/not available yet/);assert.ok(section.textContent.includes(copy));dom.window.close();
 }
 const css=readFileSync('src/components/ui/comments/comments-section.css','utf8');assert.match(css,/var\(--comments-panel-bg,var\(--page-bg\)\)/);assert.match(css,/@media\(max-width:420px\)/);assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b/i);
});

test('compose form opens and cancels without sending unavailable comments',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','Event','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]};globalThis.IS_REACT_ACT_ENVIRONMENT=true;let requests=0;globalThis.fetch=()=>{requests++;throw Error('unexpected request')};
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentsSection.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(mod.exports.CommentsSection,{fa:true,firstMessage:'اولین نظر'})));const create=document.querySelector('.comments-section__create');assert.equal(document.querySelector('textarea'),null);await act(async()=>create.click());assert.equal(create.getAttribute('aria-expanded'),'true');assert.equal(create.getAttribute('aria-controls'),document.querySelector('form').id);assert.match(document.querySelector('.comments-section__notice').textContent,/دیدگاه کاربران پس از بررسی نمایش داده می‌شود/);assert.equal(document.querySelector('textarea').maxLength,1000);assert.equal(document.querySelector('textarea').getAttribute('dir'),'rtl');assert.equal(document.querySelector('textarea').getAttribute('placeholder'),'دیدگاهت رو اینجا بنویس…');assert.equal(document.querySelector('.comments-section__submit').disabled,true);assert.match(document.getElementById(document.querySelector('.comments-section__submit').getAttribute('aria-describedby')).textContent,/هنوز فعال نشده/);await act(async()=>document.querySelector('.comments-section__cancel').click());assert.equal(document.querySelector('form'),null);assert.equal(document.activeElement,create);assert.equal(create.getAttribute('aria-expanded'),'false');assert.equal(requests,0)}finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('authentication prompt distinguishes guests from unresolved or failed sessions',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','Event']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;toasts=[];
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentsSection.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 try{const render=()=>root.render(React.createElement(mod.exports.CommentsSection,{fa:true,firstMessage:'اولین نظر'}));for(const [state,expected] of [['loading',/بررسی وضعیت/],['error',/ممکن نشد/],['ready',/وارد حساب شو یا ثبت‌نام کن/]]){auth={isSignedIn:false,sessionStatus:state};await act(async()=>render());await act(async()=>document.querySelector('.comments-section__create').click());assert.match(toasts.at(-1)[0].fa,expected);assert.equal(document.querySelector('form'),null)}auth={isSignedIn:true,sessionStatus:'ready'};await act(async()=>render());await act(async()=>document.querySelector('.comments-section__create').click());assert.ok(document.querySelector('form'));auth={isSignedIn:false,sessionStatus:'ready'};await act(async()=>render());assert.equal(document.querySelector('form'),null)}finally{auth={isSignedIn:true,sessionStatus:'ready'};await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('signed-in author submits through CSRF-protected endpoint and sees pending confirmation',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','Event','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;const calls=[];toasts=[];
 globalThis.fetch=async(url,options)=>{calls.push([url,options]);return url==='/api/v1/comments/csrf'?{ok:true,json:async()=>({data:{csrfToken:'a'.repeat(43)}})}:{ok:true,json:async()=>({data:{status:'pending'}})}};
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentsSection.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:name.endsWith('.css')?{}:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(mod.exports.CommentsSection,{fa:true,firstMessage:'اولین نظر',podcastId:'11111111-1111-4111-8111-111111111111'})));await act(async()=>document.querySelector('.comments-section__create').click());const input=document.querySelector('textarea');await act(async()=>{input[Object.keys(input).find(key=>key.startsWith('__reactProps$'))].onChange({target:{value:'دیدگاه'}})});assert.equal(document.querySelector('.comments-section__submit').disabled,false);await act(async()=>{document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,0))});assert.equal(calls.length,2);assert.equal(calls[1][1].headers['X-CSRF-Token'],'a'.repeat(43));assert.deepEqual(JSON.parse(calls[1][1].body),{body:'دیدگاه',parentId:null});assert.match(toasts.at(-1)[0].fa,/برای بررسی ارسال شد/);assert.equal(document.querySelector('form'),null)}finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('empty published podcast comments use a visible discussion icon and no space before punctuation',()=>{
 const list=readFileSync('src/components/ui/comments/CommentList.tsx','utf8'),detail=readFileSync('src/features/home-podcasts/PublicPodcastDetail.tsx','utf8');
 assert.match(list,/comments-section__empty-icon[^>]*><svg viewBox="0 0 48 48"/);for(const source of [list,detail]){assert.ok(source.includes('اولین نظر دهنده پادکست باش!'));assert.ok(!source.includes('اولین نظر دهنده پادکست باش !'))}
});
