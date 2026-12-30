import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {build} from 'esbuild';
const require=createRequire(import.meta.url);

test('Tiptap editor renders right-to-left and supports basic formatting, code and tables',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true}),originals={};
 for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','SVGElement','Element','Node','NodeFilter','MutationObserver','DOMParser','getComputedStyle','MouseEvent','KeyboardEvent','Event','CustomEvent','requestAnimationFrame','cancelAnimationFrame']){
  originals[key]=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value:dom.window[key],writable:true,configurable:true});
 }
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;let revoked=0;URL.createObjectURL=()=>`blob:article-preview`;URL.revokeObjectURL=()=>revoked++;
 const result=await build({entryPoints:['src/features/administration/articles/ArticleEditor.tsx'],bundle:true,write:false,platform:'node',format:'cjs',external:['react','react-dom','react/jsx-runtime'],loader:{'.css':'empty'},plugins:[{name:'locale',setup(build){build.onResolve({filter:/^@\/hooks\/use-locale$/},()=>({path:'locale',namespace:'mock'}));build.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'exports.useLocale = () => ({language: "fa"});',loader:'js'}))}}]});
 const mod={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(require,mod,mod.exports);
 const {createRoot}=await import('react-dom/client');const root=createRoot(document.getElementById('root'));
 const click=async text=>{const button=[...document.querySelectorAll('button')].find(element=>element.getAttribute('aria-label')===text);assert.ok(button,text);await act(async()=>button.dispatchEvent(new MouseEvent('click',{bubbles:true})))};
 try {
  const contentEvents=[];const onContentChange=value=>contentEvents.push(value);
  await act(async()=>root.render(React.createElement(mod.exports.default,{onContentChange,onSnapshotReady:()=>{}})));
  assert.equal(contentEvents.at(-1),false);
  const editable=document.querySelector('[contenteditable=true]');assert.ok(editable);assert.equal(editable.getAttribute('dir'),'rtl');assert.match(document.body.textContent,/تغییرات ذخیره‌نشده/);
  const frame=document.querySelector('.article-editor__frame');assert.ok(frame);assert.ok(frame.contains(editable));assert.equal(frame.querySelector('[role=toolbar]'),document.querySelector('.article-editor__toolbar'));
  const alignNames=['چپ‌چین','وسط‌چین','راست‌چین'],alignButtons=[...document.querySelectorAll('.article-editor__toolbar button')].filter(button=>alignNames.includes(button.getAttribute('aria-label')));assert.deepEqual(alignButtons.map(button=>button.getAttribute('aria-label')),alignNames);assert.equal(alignButtons[2].getAttribute('aria-pressed'),'true');assert.deepEqual(alignButtons.map(button=>button.querySelector('path').getAttribute('d')),['M4 5h16M4 10h10M4 15h16M4 20h10','M4 5h16M7 10h10M4 15h16M7 20h10','M4 5h16M10 10h10M4 15h16M10 20h10']);
  for(const [index,name] of alignNames.entries()){await click(name);assert.equal(alignButtons[index].getAttribute('aria-pressed'),'true');assert.equal(editable.querySelector('h1').style.textAlign,['left','center','right'][index])}
  const heading=document.querySelector('select[aria-label="سبک پاراگراف"]');assert.equal(heading.options.length,7);assert.equal(heading.value,'1');assert.ok(heading.options[0].hidden);assert.ok(document.querySelector('.article-editor__content h1'));assert.deepEqual([...heading.options].slice(1).map(option=>option.textContent),['H1','H2','H3','H4','H5','H6']);
  assert.ok(document.querySelector('button[aria-label="رنگ متن"]'));assert.ok(document.querySelector('button[aria-label="رنگ هایلایت"]'));
  for(let level=1;level<=6;level++){await act(async()=>{heading.value=String(level);heading.dispatchEvent(new Event('change',{bubbles:true}))});assert.ok(document.querySelector(`.article-editor__content h${level}`));}
  await click('پاراگراف معمولی');assert.equal(heading.value,'0');assert.ok(document.querySelector('.article-editor__content p'));
  const instance=editable.editor;assert.ok(instance);
  await act(async()=>{instance.commands.setContent('<p>test</p>');instance.commands.setTextSelection({from:1,to:5})});assert.equal(contentEvents.at(-1),true);
  await click('رنگ متن');await click('رنگ هایلایت');
  const marks=instance.getJSON().content[0].content[0].marks;assert.ok(marks.some(mark=>mark.type==='textStyle'&&mark.attrs.color==='#ef4444'));assert.ok(marks.some(mark=>mark.type==='highlight'&&mark.attrs.color==='#fef08a'));
  const serialized=instance.getJSON();const html=instance.getHTML();assert.match(html,/<mark[^>]*><span/);assert.match(html,/data-color="#fef08a"/);assert.match(html,/color: rgb\(239, 68, 68\)/);
  await act(async()=>instance.commands.setContent(serialized));assert.ok(instance.getJSON().content[0].content[0].marks.some(mark=>mark.type==='highlight'));
  await act(async()=>{instance.commands.setTextSelection({from:1,to:5});instance.commands.unsetMark('highlight');instance.commands.unsetMark('textStyle')});
  assert.equal(instance.getJSON().content[0].content[0].marks,undefined);
  await act(async()=>{instance.commands.setTextSelection({from:1,to:5})});
  await click('انتخاب رنگ متن');assert.ok(document.querySelector('.article-color-popover'));
  await click('رنگ متن #1D4ED8');assert.ok(instance.getJSON().content[0].content[0].marks.some(mark=>mark.type==='textStyle'&&mark.attrs.color==='#1d4ed8'));
  await act(async()=>{instance.commands.setContent('<p><span style="color: rgb(17, 34, 51)"><mark data-color="#fef08a">legacy</mark></span></p>')});
  const restored=instance.getJSON().content[0].content[0].marks;assert.ok(restored.some(mark=>mark.type==='textStyle'&&mark.attrs.color==='#112233'));assert.ok(restored.some(mark=>mark.type==='highlight'&&mark.attrs.color==='#fef08a'));
  await act(async()=>instance.commands.setContent('<p></p>'));assert.equal(contentEvents.at(-1),false);

  await click('درشت');assert.equal([...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='درشت').getAttribute('aria-pressed'),'true');
  await click('فهرست');assert.ok(document.querySelector('.article-editor__content ul'));
  await click('فهرست');await click('شماره‌دار');assert.ok(document.querySelector('.article-editor__content ol'));await click('شماره‌دار');await click('فهرست');
  await click('فهرست');await click('بلوک کد');assert.ok(document.querySelector('.article-editor__content pre code'));assert.ok(document.querySelector('select[aria-label="زبان کد"]'));
  await click('بلوک کد');await click('درج جدول');assert.ok(document.querySelector('.article-editor__content table'));assert.equal(document.querySelectorAll('.article-editor__content tr').length,3);
  await click('افزودن سطر');assert.equal(document.querySelectorAll('.article-editor__content tr').length,4);
  await act(async()=>root.render(React.createElement(mod.exports.default,{key:'fresh'})));
  const input=document.querySelector('input[type=file]');
  async function choose(file){await act(async()=>{Object.defineProperty(input,'files',{configurable:true,value:[file]});input.dispatchEvent(new Event('change',{bubbles:true}))})}
  await choose({name:'evil.svg',type:'image/svg+xml',size:10});assert.match(document.body.textContent,/فقط تصویر JPG/);
  await choose({name:'large.png',type:'image/png',size:10*1024*1024+1});assert.match(document.body.textContent,/حداکثر ۱۰ مگابایت/);
  await choose({name:'cover.png',type:'image/png',size:512});assert.equal(document.querySelector('.article-editor__content img').getAttribute('src'),'blob:article-preview');assert.equal(document.querySelector('.article-editor__content img').getAttribute('alt'),'cover.png');assert.equal(document.querySelectorAll('[data-resize-handle]').length,0);
  for(let i=0;i<3;i++)await choose({name:`${i}.png`,type:'image/png',size:10*1024*1024});
  await choose({name:'over-budget.png',type:'image/png',size:10*1024*1024});assert.match(document.body.textContent,/مجموعاً ۴۰ مگابایت/);assert.ok(document.querySelector('.article-editor__content img'));
  const restoredFile={name:'restored.webp',type:'image/webp',size:20};let snapshot;const register=read=>{snapshot=read};
  await act(async()=>root.render(React.createElement(mod.exports.default,{key:'restored',initialContent:{type:'doc',content:[{type:'image',attrs:{src:'blob:restored',alt:'restored'}}]},initialFiles:new Map([['blob:restored',restoredFile]]),onSnapshotReady:register})));
  assert.equal(document.querySelector('.article-editor__content img').getAttribute('src'),'blob:restored');const value=snapshot();assert.equal(value.content.content[0].attrs.src,'upload:0');assert.equal(value.images[0],restoredFile);

 }finally{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,80));root.unmount();await new Promise(resolve=>setTimeout(resolve,80))});assert.equal(revoked,4);URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;dom.window.close();for(const key of Object.keys(originals)){if(originals[key])Object.defineProperty(globalThis,key,originals[key]);else delete globalThis[key]}delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});


test('the editor frame owns the focus ring while its toolbar stays sticky',()=>{
 const css=readFileSync('src/features/administration/articles/article-editor.css','utf8');
 assert.match(css,/\.article-editor__frame:focus-within\s*\{[^}]*box-shadow:/);
 assert.match(css,/\.article-editor__toolbar\s*\{[^}]*position:sticky/);
 assert.match(css,/\.article-editor__content:focus-visible\s*\{\s*outline:none/);
});


test('toolbar remains on one horizontally scrollable row',()=>{
 const css=readFileSync('src/features/administration/articles/article-editor.css','utf8');
 const toolbar=css.match(/\.article-editor__toolbar \{([^}]*)\}/)?.[1]??'';
 const group=css.match(/\.article-editor__tool-group \{([^}]*)\}/)?.[1]??'';
 assert.match(toolbar,/overflow-x:auto/);assert.match(toolbar,/flex-wrap:nowrap/);
 assert.match(group,/flex:none/);assert.match(group,/flex-wrap:nowrap/);
});
