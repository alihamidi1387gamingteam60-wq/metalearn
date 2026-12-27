import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('shared comment cards render nested replies and domain badge without injecting HTML',()=>{
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentThread.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name==='@/components/ui/icon/Icon'?{Icon:()=>null}:name.endsWith('.css')?{}:require(name),mod,mod.exports);
 const reply={id:'b',authorName:'نویسنده',avatarId:2,body:'پاسخ',createdAt:'2026-01-01T00:00:00Z',highlighted:true,replies:[]},root={id:'a',authorName:'مخاطب',avatarId:null,body:'<script>alert(1)</script>',createdAt:'2026-01-01T00:00:00Z',highlighted:false,replies:[reply]};
 const dom=new JSDOM(renderToStaticMarkup(React.createElement(mod.exports.CommentThread,{items:[root],fa:true,highlightLabel:'ضبط‌کننده'}))),doc=dom.window.document;
 assert.equal(doc.querySelectorAll('article').length,2);assert.equal(doc.querySelectorAll('script').length,0);assert.equal(doc.querySelector('.comment-thread__body').textContent,root.body);assert.equal(doc.querySelector('.comment-thread__badge').textContent,'ضبط‌کننده');assert.match(doc.querySelector('.comment-thread__role').textContent,/^کاربر$/);assert.ok(doc.querySelector('article .comment-thread__replies article'));assert.ok([...doc.querySelectorAll('button')].every(button=>button.disabled));assert.equal(doc.querySelector('img').getAttribute('src'),'/avatars/avatar-2.png');dom.window.close();
});

test('comment photo uses scoped public endpoint and falls back to built-in avatar or icon',async()=>{
 const {createRoot}=await import('react-dom/client'),{act}=React;
 const dom=new JSDOM('<div id="root"></div>'),old={};for(const key of ['window','document','HTMLElement','Event']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentThread.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name==='@/components/ui/icon/Icon'?{Icon:()=>React.createElement('svg',{'data-fallback':'icon'})}:name.endsWith('.css')?{}:require(name),mod,mod.exports);
 const item={id:'comment',authorName:'User',avatarId:2,hasPhoto:true,body:'hello',createdAt:'2026-01-01T00:00:00Z',highlighted:false,replies:[]},root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(mod.exports.CommentThread,{items:[item],podcastId:'podcast',fa:false,highlightLabel:'Recorder'})));let img=document.querySelector('img');assert.equal(img.getAttribute('src'),'/api/v1/comments/podcast/comment/author-photo');await act(async()=>img.dispatchEvent(new Event('error')));img=document.querySelector('img');assert.equal(img.getAttribute('src'),'/avatars/avatar-2.png');await act(async()=>img.dispatchEvent(new Event('error')));assert.equal(document.querySelector('img'),null);assert.ok(document.querySelector('[data-fallback=icon]'))}finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('root and reply badges use explicit roles, keeping recorder and staff identities separate',()=>{
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentThread.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name==='@/components/ui/icon/Icon'?{Icon:()=>null}:name.endsWith('.css')?{}:require(name),mod,mod.exports);
 const item={id:'x',authorName:'Name',avatarId:null,body:'hello',createdAt:'2026-01-01T00:00:00Z',highlighted:false,replies:[]};
 for(const reply of [false,true])for(const [role,recorder,labels] of [['owner',false,['مدیر']],['admin',false,['ادمین']],[null,true,['ضبط‌کننده']],['admin',true,['ضبط‌کننده','ادمین']],['owner',true,['ضبط‌کننده','مدیر']],[null,false,[]]]){
  const dom=new JSDOM(renderToStaticMarkup(React.createElement(mod.exports.CommentCard,{item:{...item,authorRole:role,highlighted:recorder},reply,fa:true,highlightLabel:'ضبط‌کننده'})));assert.deepEqual([...dom.window.document.querySelectorAll('.comment-thread__badge')].map(node=>node.textContent),labels);assert.equal(!!dom.window.document.querySelector('.comment-thread__role'),labels.length===0);dom.window.close();
 }
 const root=new JSDOM(renderToStaticMarkup(React.createElement(mod.exports.CommentCard,{item:{...item,authorRole:'admin'},fa:false,highlightLabel:'Recorder'})));assert.equal(root.window.document.querySelector('.comment-thread__badge').textContent,'Admin');root.window.close();
});
