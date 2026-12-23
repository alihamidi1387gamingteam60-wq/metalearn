import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('review detail approves the shown revision once and returns to queue',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const k of ['window','document','HTMLElement','MouseEvent']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const calls=[],nav=[];let done;
 const mocks={'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/image':{__esModule:true,default:()=>null},'next/navigation':{useSearchParams:()=>({get:()=> '1'}),useRouter:()=>({push:path=>nav.push(path),refresh:()=>nav.push('refresh')})},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:()=>null},'@/components/ui/toast/toast':{showToast:()=>{}},'../AccountRow':{AccountRow:()=>null},'./podcasts.css':{},
 '../admin-api':{adminGet:async()=>({id:'podcast',title:'عنوان',authorId:'author',authorName:'Author',publisherId:null,description:'Text',status:'pending',feedback:null,tags:[],related:[],reviewRevisionId:'revision'}),adminPut:(path,body)=>{calls.push([path,body]);return new Promise(resolve=>{done=resolve})}},
 './PodcastApproveDialog':{PodcastApproveDialog:({onConfirm,busy})=>React.createElement('button',{disabled:busy,onClick:onConfirm},'confirm')}
 };
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastDetailPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(record.exports.PodcastDetailPage,{id:'podcast'}));await new Promise(r=>setTimeout(r,0))});const approve=[...document.querySelectorAll('button')].find(b=>b.textContent==='تأیید و انتشار'),reject=[...document.querySelectorAll('button')].find(b=>b.textContent==='رد');assert.ok(approve);assert.equal(reject.disabled,true);await act(async()=>approve.click());const confirm=[...document.querySelectorAll('button')].find(b=>b.textContent==='confirm');await act(async()=>{confirm.click();confirm.click()});assert.equal(calls.length,1);assert.deepEqual(calls[0],['podcasts/review/podcast/approve',{revisionId:'revision',confirmation:'تایید'}]);await act(async()=>done({data:{status:'published'}}));assert.deepEqual(nav,['/admin/podcasts/queue','refresh']);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('podcast author and publisher names are plain text, not account links',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const k of ['window','document','HTMLElement','MouseEvent']){old[k]=globalThis[k];globalThis[k]=dom.window[k]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const mocks={'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/image':{__esModule:true,default:()=>null},'next/navigation':{useSearchParams:()=>({get:()=>null}),useRouter:()=>({})},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:()=>null},'@/components/ui/toast/toast':{showToast:()=>{}},'../AccountRow':{AccountRow:()=>null},'./podcasts.css':{},'./PodcastApproveDialog':{PodcastApproveDialog:()=>null},'../admin-api':{adminGet:async()=>({id:'podcast',title:'عنوان',authorId:'author',authorName:'Author',publisherId:'publisher',publisherName:'Publisher',description:'Text',status:'published',feedback:null,tags:[],related:[]})}};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastDetailPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(record.exports.PodcastDetailPage,{id:'podcast'}));await new Promise(r=>setTimeout(r,0))});const fields=[...document.querySelectorAll('.admin-detail-field')];assert.equal(fields[0].querySelector('strong').textContent,'Author');assert.equal(fields[1].querySelector('strong').textContent,'Publisher');assert.equal(fields[0].querySelector('a,button'),null);assert.equal(fields[1].querySelector('a,button'),null)}finally{await act(async()=>root.unmount());dom.window.close();for(const k of Object.keys(old))globalThis[k]=old[k];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
