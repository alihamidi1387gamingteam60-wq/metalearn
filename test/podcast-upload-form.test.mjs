import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const tagUtils={};new Function('exports',ts.transpileModule(readFileSync('src/features/administration/tag-utils.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(tagUtils);

test('upload form supports local file selection and tag validation without claiming an upload',async()=>{
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),originals={};
  for(const k of ['window','document','HTMLElement','HTMLInputElement','MouseEvent','KeyboardEvent','Event','HTMLTextAreaElement']){originals[k]=globalThis[k];globalThis[k]=dom.window[k]}
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;let revoked=0;URL.createObjectURL=()=>`blob:preview`;URL.revokeObjectURL=()=>revoked++;
  const {createRoot}=await import('react-dom/client');
  const uploads=[],discarded=[];let refreshed=0,progressCallback,uploadedCallback,finish,finishStage,rejectStage;
  const mocks={'../tag-utils':tagUtils,'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./RelatedPodcastPicker':{RelatedPodcastPicker:()=>null},'./podcast-edit-errors':{editErrorMessage:()=> 'edit error'},'@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation':{useRouter:()=>({push(){}})},'@/components/ui/toast/toast':{showToast(){}},'./podcast-upload-api':{EditRateLimitError:class EditRateLimitError extends Error {},stagePodcastAudio:(file,signal,progress,uploaded)=>{progressCallback=progress;uploadedCallback=uploaded;return new Promise((resolve,reject)=>{finishStage=resolve;rejectStage=reject})},discardPodcastAudio:id=>{discarded.push(id);return Promise.resolve()},uploadPodcast:data=>{uploads.push(data);return new Promise(resolve=>{finish=resolve})}},'./PodcastSubmitDialog':{PodcastSubmitDialog:({onConfirm})=>React.createElement('button',{onClick:onConfirm},'confirm-upload')}};
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastUploadForm.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));
  const click=async el=>act(async()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  const input=async (el,value)=>act(async()=>{Object.getOwnPropertyDescriptor(el instanceof dom.window.HTMLTextAreaElement?dom.window.HTMLTextAreaElement.prototype:dom.window.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
  const file=async (el,entry)=>act(async()=>{Object.defineProperty(el,'files',{configurable:true,value:[entry]});el.dispatchEvent(new Event('change',{bubbles:true}));});
  try {
    await act(async()=>root.render(React.createElement(record.exports.PodcastUploadForm,{owner:false,onSubmitted:()=>{refreshed++}})));
    assert.match(document.querySelector('#podcast-title-limit').textContent,/۰ \/ ۱۰۰/);assert.equal(document.querySelector('progress').value,0);assert.match(document.body.textContent,/هنوز شروع نشده/);assert.ok([...document.querySelectorAll('button')].find(e=>e.textContent==='ارسال برای بررسی').disabled);
    const files=document.querySelectorAll('input[type=file]');await file(files[0],{name:'audio.exe',size:10});assert.match(document.body.textContent,/فقط فایل MP3 یا M4A/);
    await file(files[0],{name:'audio.mp3',size:101*1024*1024});assert.match(document.body.textContent,/حداکثر ۱۰۰ مگابایت باشد/);
    await file(files[0],{name:'renamed.mp3',size:2048});await act(async()=>rejectStage(new Error('INVALID_AUDIO')));assert.match(document.querySelector('#podcast-audio-error').textContent,/فرمت یا محتوای فایل صوتی قابل پشتیبانی نیست/);assert.match(document.querySelector('#podcast-audio-error').textContent,/تغییر پسوند به‌تنهایی کافی نیست/);
    await file(files[0],{name:'interrupted.mp3',size:2048});await click([...document.querySelectorAll('button')].find(e=>e.textContent==='حذف فایل صوتی'));assert.doesNotMatch(document.body.textContent,/interrupted.mp3/);await act(async()=>finishStage('late-stage-id'));assert.deepEqual(discarded,['late-stage-id']);assert.match(document.body.textContent,/هنوز شروع نشده/);
    await file(files[0],{name:'completed.mp3',size:2048});await act(async()=>finishStage('saved-stage-id'));await click([...document.querySelectorAll('button')].find(e=>e.textContent==='حذف فایل صوتی'));assert.deepEqual(discarded,['late-stage-id','saved-stage-id']);assert.doesNotMatch(document.body.textContent,/completed.mp3/);
    await file(files[0],{name:'podcast.MP3',size:2048});assert.match(document.body.textContent,/podcast.MP3/);await act(async()=>progressCallback(37));assert.equal(document.querySelector('progress').value,37);await act(async()=>{progressCallback(100);uploadedCallback()});assert.match(document.body.textContent,/در حال پردازش سرور/);await act(async()=>finishStage('11111111-1111-4111-8111-111111111111'));assert.equal(document.querySelector('.podcast-upload-form audio'),null);assert.doesNotMatch(document.body.textContent,/پیش از ثبت می‌توانی آن را گوش کنی/);await file(files[1],{name:'cover.png',type:'image/png',size:512});assert.match(document.body.textContent,/cover.png/);assert.equal(document.querySelector('.podcast-upload-cover-preview img').getAttribute('src'),'blob:preview');
    await click([...document.querySelectorAll('button')].find(e=>e.textContent==='حذف تصویر کاور'));assert.equal(document.querySelector('.podcast-upload-cover-preview img'),null);assert.doesNotMatch(document.body.textContent,/cover.png/);assert.ok(revoked>0);
    await file(files[1],{name:'valid-large.png',type:'image/png',size:10*1024*1024});assert.match(document.body.textContent,/valid-large.png/);
    await file(files[1],{name:'large.png',type:'image/png',size:10*1024*1024+1});assert.match(document.body.textContent,/حداکثر ۱۰ مگابایت باشد/);assert.equal(document.querySelector('.podcast-upload-cover-preview img'),null);assert.ok(revoked>0);
    await file(files[1],{name:'fake.png',type:'image/gif',size:512});assert.match(document.body.textContent,/فقط تصویر JPG/);
    assert.doesNotMatch(document.body.textContent,/دوبار روی تگ/);
    const tag=document.querySelector('[aria-label="تگ جدید"]'),add=[...document.querySelectorAll('button')].find(e=>e.textContent==='افزودن');
    await input(tag,'####برنامه نویسی');await click(add);assert.match(document.querySelector('.podcast-tag').textContent,/#برنامه_نویسی/);await input(tag,'#برنامه_نویسی');await click(add);assert.match(document.body.textContent,/این تگ قبلاً اضافه شده/);await click(document.querySelector('.podcast-tag button'));
    await input(tag,'#    ');assert.equal(tag.value,'#');await click(add);assert.match(document.body.textContent,/بعد از # نام تگ را بنویس/);
    await input(tag,'#   سلام   دنیا   ');assert.equal(tag.value,'#سلام_دنیا_');await click(add);assert.match(document.querySelector('.podcast-tag').textContent,/#سلام_دنیا_/);await click(document.querySelector('.podcast-tag button'));
    await input(tag,'#برنامه نویسی');await click(add);assert.match(document.querySelector('.podcast-tag').textContent,/#برنامه_نویسی/);
    await input(tag,'#برنامه_نویسی');await click(add);assert.match(document.body.textContent,/این تگ قبلاً اضافه شده/);
    await input(tag,'#پادکست\u00a0جدید');await act(async()=>{tag.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));});assert.equal(document.querySelectorAll('.podcast-tag').length,2);assert.match(document.body.textContent,/#پادکست_جدید/);
    await act(async()=>document.querySelector('.podcast-tag').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})));assert.equal(document.querySelectorAll('.podcast-tag').length,1);
    await click(document.querySelector('.podcast-tag button'));assert.equal(document.querySelectorAll('.podcast-tag').length,0);
    await file(files[1],{name:'cover.png',type:'image/png',size:512});await input(document.querySelector('input[placeholder="عنوان پادکست را بنویس"]'),'عنوان');assert.match(document.querySelector('#podcast-title-limit').textContent,/۵ \/ ۱۰۰/);
    const submit=[...document.querySelectorAll('button')].find(e=>e.textContent==='ارسال برای بررسی');assert.equal(submit.disabled,true);
    await input(document.querySelector('textarea'),'   ');assert.equal(submit.disabled,true);await input(document.querySelector('textarea'),'توضیح');assert.equal(submit.disabled,true);
    await input(tag,'#تست');await click(add);assert.equal(submit.disabled,false);await input(tag,'#ناتمام');assert.equal(submit.disabled,true);await input(tag,'');assert.equal(submit.disabled,false);
    const description=document.querySelector('textarea');assert.equal(description.maxLength,1000);assert.match(document.querySelector('#podcast-description-limit').textContent,/حداکثر ۱۰۰۰ نویسه/);assert.doesNotMatch(document.querySelector('#podcast-description-limit').textContent,/کلمه/);await input(description,'پ'.repeat(1000));assert.equal(submit.disabled,false);await input(description,'پ'.repeat(1001));assert.equal(description.getAttribute('aria-invalid'),'true');assert.equal(submit.disabled,true);await input(description,'توضیح');
    await click(submit);await click([...document.querySelectorAll('button')].find(e=>e.textContent==='confirm-upload'));
    assert.equal(document.querySelector('fieldset').disabled,true);assert.equal([...document.querySelectorAll('button')].some(e=>e.textContent==='confirm-upload'),false);
    assert.equal(refreshed,0);
    await act(async()=>{finish({status:'pending'});await Promise.resolve()});assert.equal(document.querySelector('fieldset').disabled,false);assert.equal(document.querySelector('progress').value,100);assert.match(document.body.textContent,/ارسال موفق/);
    assert.equal(uploads.length,1);assert.equal(uploads[0].stagedAudio,'11111111-1111-4111-8111-111111111111');assert.equal(uploads[0].confirmation,'ارسال برای بررسی');assert.equal(uploads[0].title,'عنوان');assert.equal(uploads[0].description,'توضیح');assert.deepEqual(uploads[0].tags,['#تست']);assert.deepEqual(uploads[0].related,[]);assert.equal(refreshed,1);
  } finally {await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(originals))globalThis[k]=originals[k];URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
