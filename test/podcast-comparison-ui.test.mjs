import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('review comparison switches entire versions and marks textual, tag, related and media changes',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','MouseEvent']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const {createRoot}=await import('react-dom/client');const base={id:'p',authorName:'Author',publisherId:null,publishedAt:null,audioFormat:'mp3',audioBytes:123,status:'pending',feedback:null,reviewRevisionId:'revision',description:'same old text',title:'Old title',tags:['#old','#same'],related:[{id:'old',title:'Old related',authorName:'A'}]};const after={...base,title:'New title',description:'same new text',tags:['#new','#same'],related:[{id:'new',title:'New related',authorName:'B'}]};
 let own=false;const mocks={'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/image':{__esModule:true,default:()=>null},'next/navigation':{useSearchParams:()=>({get:key=>key==='working'?'1':key==='from'&&own?'upload':null}),useRouter:()=>({})},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:({src})=>React.createElement('audio',{src})},'@/components/ui/toast/toast':{showToast(){}},'../AccountRow':{AccountRow:({name})=>React.createElement('div',null,name)},'./podcasts.css':{},'./PodcastRejectDialog':{PodcastRejectDialog:()=>null},'./PodcastApproveDialog':{PodcastApproveDialog:()=>null},'../admin-api':{adminGet:async path=>path.includes('/comparison?')?{before:base,after,mediaChanged:{audio:true,cover:true}}:own?{...after,reviewRevisionId:null,comparisonRevisionId:'revision'}:after}};
 const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastDetailPage.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(mod.exports.PodcastDetailPage,{id:'p'}));await new Promise(r=>setTimeout(r,0))});let buttons=[...document.querySelectorAll('.podcast-compare__tabs button')];assert.equal(buttons.length,2);assert.equal(buttons[1].getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('h1 ins').textContent.trim(),'New');assert.equal(document.querySelector('.podcast-detail__description ins').textContent.trim(),'new');assert.match(document.body.textContent,/New audio file/);assert.ok(document.querySelector('.podcast-tag.podcast-compare__after'));assert.match(document.querySelector('audio').getAttribute('src'),/comparison\/after\/audio\?revision=revision/);
  await act(async()=>buttons[0].click());assert.equal(buttons[0].getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('h1 del').textContent.trim(),'Old');assert.equal(document.querySelector('.podcast-detail__description del').textContent.trim(),'old');assert.ok(document.querySelector('.podcast-tag.podcast-compare__before'));assert.match(document.querySelector('audio').getAttribute('src'),/comparison\/before\/audio\?revision=revision/);assert.match(document.body.textContent,/Old related/);assert.match(document.body.textContent,/Approve and publish/);
  own=true;await act(async()=>{root.render(React.createElement(mod.exports.PodcastDetailPage,{id:'p',key:'own'}));await new Promise(r=>setTimeout(r,0))});assert.equal(document.querySelectorAll('.podcast-compare__tabs button').length,2);assert.equal(document.querySelector('.podcast-review-actions'),null);assert.equal(document.querySelector('.admin-detail-back').getAttribute('href'),'/admin/podcasts/upload');assert.match(document.querySelector('audio').getAttribute('src'),/comparison\/after\/audio\?revision=revision/);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('comparison uses text colour without coloured highlight backgrounds',()=>{
 const css=readFileSync('src/features/administration/podcasts/podcasts.css','utf8');
 assert.match(css,/\.podcast-detail del,\.podcast-detail ins\s*\{[^}]*background:transparent/);
 assert.match(css,/\.podcast-detail del,\.podcast-compare__before\s*\{\s*color:#[0-9a-f]+;\s*\}/i);
 assert.match(css,/\.podcast-detail ins,\.podcast-compare__after\s*\{\s*color:#[0-9a-f]+;\s*\}/i);
 assert.match(css,/\.podcast-tag\.podcast-compare__before,\.podcast-tag\.podcast-compare__after\s*\{[^}]*background:transparent/);
});
