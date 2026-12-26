import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}

test('public player persists across internal view changes and coordinates with panel audio',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','HTMLMediaElement','Event','MouseEvent']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const paused=new WeakMap();Object.defineProperty(dom.window.HTMLMediaElement.prototype,'paused',{configurable:true,get(){return paused.get(this)!==false}});dom.window.HTMLMediaElement.prototype.play=function(){paused.set(this,false);this.dispatchEvent(new Event('play'));return Promise.resolve()};dom.window.HTMLMediaElement.prototype.pause=function(){paused.set(this,true);this.dispatchEvent(new Event('pause'))};dom.window.HTMLMediaElement.prototype.load=function(){};
 const {PodcastPlayerProvider,usePodcastPlayer}=compile('src/features/persistent-podcast/PodcastPlayer.tsx',{'next/link':{default:({href,children,...p})=>React.createElement('a',{href,...p},children)},'@/features/home-podcasts/podcast-display':{podcastHref:id=>`/podcasts/${id}`},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./podcast-player.css':{}});
 const {AudioPlayer}=compile('src/components/ui/audio-player/AudioPlayer.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./audio-player.css':{}});
 function Page({id}){const p=usePodcastPlayer();return React.createElement('button',{id:'start',onClick:()=>p.toggle({id,title:id})},'start')}
 const root=createRoot(document.getElementById('root'));try{
  const render=id=>root.render(React.createElement(PodcastPlayerProvider,null,React.createElement(Page,{id}),React.createElement(AudioPlayer,{src:'/panel/audio',label:'Panel'})));await act(async()=>render('one'));const audio=document.querySelector('.persistent-podcast__audio');assert.equal(document.querySelector('.persistent-podcast'),null);
  await act(async()=>document.querySelector('#start').click());assert.equal(audio.paused,false);assert.match(audio.getAttribute('src'),/podcasts\/one\/audio/);assert.ok(document.body.classList.contains('has-persistent-podcast'));
  await act(async()=>render('two'));assert.equal(document.querySelector('.persistent-podcast__audio'),audio);assert.equal(audio.paused,false);assert.match(document.querySelector('.persistent-podcast__track').textContent,/one/);
  const panel=document.querySelector('audio:not(.persistent-podcast__audio)');await act(async()=>{await panel.play()});assert.equal(audio.paused,true);assert.ok(document.querySelector('.persistent-podcast'));await act(async()=>document.querySelector('#start').click());assert.equal(audio.paused,false);assert.equal(panel.paused,true);assert.match(audio.getAttribute('src'),/podcasts\/two\/audio/);
  await act(async()=>document.querySelector('[aria-label="Close player"]').click());assert.equal(audio.paused,true);assert.equal(audio.hasAttribute('src'),false);assert.equal(document.querySelector('.persistent-podcast'),null);assert.equal(document.body.classList.contains('has-persistent-podcast'),false);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('waveform derives peaks from audio samples and rejects oversized responses',async()=>{
 const oldFetch=globalThis.fetch,oldContext=globalThis.AudioContext;let closed=0,oversized=false;globalThis.fetch=async()=>new Response(new Uint8Array([1,2,3]),{headers:{'content-length':oversized?String(17*1024*1024):'3'}});globalThis.AudioContext=class{async decodeAudioData(){return {duration:2,numberOfChannels:1,getChannelData:()=>new Float32Array([0.1,0.2,0.8,0.3])}}async close(){closed++}};
 const {loadWaveform}=compile('src/features/persistent-podcast/waveform.ts');try{const peaks=await loadWaveform('/audio',new AbortController().signal,2);assert.ok(Math.abs(peaks[0]-.2)<.001);assert.ok(Math.abs(peaks[1]-.8)<.001);assert.equal(closed,1);oversized=true;await assert.rejects(loadWaveform('/audio',new AbortController().signal,2));assert.equal(closed,1)}finally{globalThis.fetch=oldFetch;globalThis.AudioContext=oldContext}
});
