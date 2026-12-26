import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('public detail fetches by ID, shows the published data and keeps identity when rank changes',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','fetch']){old[key]=globalThis[key];if(key!=='fetch')globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const id='11111111-1111-4111-8111-111111111111',replacements=[];let response=200;
 globalThis.fetch=async(url,options)=>{assert.equal(url,`/api/v1/podcasts/detail/${id}`);assert.equal(options.credentials,'omit');return {ok:response===200,status:response,json:async()=>({data:{id,title:'عنوان عمومی',description:'توضیح',authorName:'نویسنده',episodeNumber:3,publishedAt:'2026-01-01',tags:['#تست']}})}};
 const mocks={'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},'next/navigation':{useRouter:()=>router},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/components/ui/audio-player/AudioPlayer':{AudioPlayer:props=>React.createElement('audio',{'data-src':props.src})},'./podcast-display':{podcastHref:(number,id)=>`/podcasts/${number}/${id}`},'./public-podcast-detail.css':{}},router={replace:(...args)=>replacements.push(args)};
 const js=ts.transpileModule(readFileSync('src/features/home-podcasts/PublicPodcastDetail.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);const {createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>{root.render(React.createElement(mod.exports.PublicPodcastDetail,{id,episode:'7'}));await new Promise(r=>setTimeout(r,0))});assert.match(document.body.textContent,/عنوان عمومی/);assert.match(document.body.textContent,/توضیح/);assert.match(document.body.textContent,/#تست/);assert.equal(document.querySelector('audio').dataset.src,`/api/v1/podcasts/${id}/audio`);assert.deepEqual(replacements,[[`/podcasts/3/${id}`,{scroll:false}]]);response=404;await act(async()=>{root.render(React.createElement(mod.exports.PublicPodcastDetail,{id,episode:'3'}));await new Promise(r=>setTimeout(r,0))});assert.match(document.body.textContent,/دیگر در دسترس نیست/);assert.equal(document.querySelector('audio'),null)}finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
