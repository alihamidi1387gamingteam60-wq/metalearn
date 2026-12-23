import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);

test('upload form supports local file selection and tag validation without claiming an upload',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
  for(const k of ['window','document','HTMLElement','HTMLInputElement','MouseEvent','KeyboardEvent','Event']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const {createRoot}=await import('react-dom/client');
  const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./RelatedPodcastPicker':{RelatedPodcastPicker:()=>null}};
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastUploadForm.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));
  const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  const input=async (el,value)=>act(async()=>{Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
  const file=async (el,entry)=>act(async()=>{Object.defineProperty(el,'files',{configurable:true,value:[entry]});el.dispatchEvent(new Event('change',{bubbles:true}));});
  try {
    await act(async()=>root.render(React.createElement(record.exports.PodcastUploadForm)));
    assert.equal(document.querySelector('progress').value,0);assert.match(document.body.textContent,/هنوز شروع نشده/);assert.ok([...document.querySelectorAll('button')].find(e=>e.textContent==='ارسال پادکست').disabled);
    const files=document.querySelectorAll('input[type=file]');await file(files[0],{name:'audio.exe',size:10});assert.match(document.body.textContent,/فقط فایل MP3 یا M4A/);
    await file(files[0],{name:'audio.mp3',size:101*1024*1024});assert.match(document.body.textContent,/حداکثر ۱۰۰ مگابایت باشد/);
    await file(files[0],{name:'podcast.MP3',size:2048});assert.match(document.body.textContent,/podcast.MP3/);await file(files[1],{name:'cover.png',type:'image/png',size:512});assert.match(document.body.textContent,/cover.png/);
    await file(files[1],{name:'large.png',type:'image/png',size:4*1024*1024});assert.match(document.body.textContent,/حداکثر ۳ مگابایت باشد/);
    await file(files[1],{name:'fake.png',type:'image/gif',size:512});assert.match(document.body.textContent,/فقط تصویر JPG/);
    assert.doesNotMatch(document.body.textContent,/دوبار روی تگ/);
    const tag=document.querySelector('[aria-label="تگ جدید"]'),add=[...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن');
    await input(tag,'برنامه نویسی');await click(add);assert.match(document.body.textContent,/تگ باید با # شروع شود/);
    await input(tag,'#برنامه نویسی');await click(add);assert.match(document.querySelector('.podcast-tag').textContent,/#برنامه نویسی/);
    await input(tag,'#برنامه نویسی');await click(add);assert.match(document.body.textContent,/این تگ قبلاً اضافه شده/);
    await input(tag,'#برنامه_نویسی');await act(async()=>{tag.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));});assert.equal(document.querySelectorAll('.podcast-tag').length,2);
    await act(async()=>document.querySelector('.podcast-tag').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));assert.equal(document.querySelectorAll('.podcast-tag').length,1);
    await click(document.querySelector('.podcast-tag button'));assert.equal(document.querySelectorAll('.podcast-tag').length,0);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
