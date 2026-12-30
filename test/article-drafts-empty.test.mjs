import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);

test('empty article drafts use the shared illustrated empty state',async()=>{
 const dom=new JSDOM('<div id="root"></div>'),old={};for(const key of ['window','document','HTMLElement']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const mocks={'../admin-api':{adminGet:async()=>({items:[],nextCursor:null})},'../AccountRow':{AccountRow:()=>null},'../AdminContentEmpty':{AdminContentEmpty:({icon,title,description})=>React.createElement('div',{className:'admin-content-empty','data-icon':icon},React.createElement('strong',null,title),React.createElement('p',null,description))},'@/components/ui/pagination/CursorPagination':{CursorPagination:()=>null},'./ArticleDraftLoader':{ArticleDraftLoader:()=>null}};
 const js=ts.transpileModule(readFileSync('src/features/administration/articles/ArticleDrafts.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(mod.exports.ArticleDrafts,{fa:true,owner:true}));await new Promise(r=>setTimeout(r,0))});const empty=document.querySelector('.admin-content-empty');assert.equal(empty.dataset.icon,'article');assert.match(empty.textContent,/هنوز پیش‌نویسی/);assert.match(empty.textContent,/نیازمند اصلاح/)}finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
