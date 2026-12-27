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
 assert.equal(doc.querySelectorAll('article').length,2);assert.equal(doc.querySelectorAll('script').length,0);assert.equal(doc.querySelector('.comment-thread__body').textContent,root.body);assert.equal(doc.querySelector('.comment-thread__badge').textContent,'ضبط‌کننده');assert.match(doc.querySelector('.comment-thread__role').textContent,/کاربر عادی/);assert.ok(doc.querySelector('article .comment-thread__replies article'));assert.ok([...doc.querySelectorAll('button')].every(button=>button.disabled));assert.equal(doc.querySelector('img').getAttribute('src'),'/avatars/avatar-2.png');dom.window.close();
});
