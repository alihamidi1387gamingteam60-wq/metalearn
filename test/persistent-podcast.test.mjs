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
 const {SkipButton}=compile('src/features/persistent-podcast/SkipButton.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'en'})}});
 const {PodcastPlayerProvider,usePodcastPlayer}=compile('src/features/persistent-podcast/PodcastPlayer.tsx',{'next/link':{default:({href,children,...p})=>React.createElement('a',{href,...p},children)},'@/features/home-podcasts/podcast-display':{podcastHref:id=>`/podcasts/${id}`},'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./podcast-player.css':{},'./SkipButton':{SkipButton}});
 const {AudioPlayer}=compile('src/components/ui/audio-player/AudioPlayer.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./audio-player.css':{}});
 function Page({id}){const p=usePodcastPlayer();return React.createElement('button',{id:'start',onClick:()=>p.toggle({id,title:id})},'start')}
 const root=createRoot(document.getElementById('root'));try{
  const render=id=>root.render(React.createElement(PodcastPlayerProvider,null,React.createElement(Page,{id}),React.createElement(AudioPlayer,{src:'/panel/audio',label:'Panel'})));await act(async()=>render('one'));const audio=document.querySelector('.persistent-podcast__audio');assert.equal(document.querySelector('.persistent-podcast'),null);
  await act(async()=>document.querySelector('#start').click());assert.equal(audio.paused,false);assert.match(audio.getAttribute('src'),/podcasts\/one\/audio/);assert.ok(document.body.classList.contains('has-persistent-podcast'));Object.defineProperty(audio,'duration',{configurable:true,value:120});await act(async()=>audio.dispatchEvent(new Event('durationchange')));audio.currentTime=60;await act(async()=>audio.dispatchEvent(new Event('timeupdate')));await act(async()=>document.querySelector('.persistent-podcast [aria-label="Back 15 seconds"]').click());assert.equal(audio.currentTime,45);await act(async()=>audio.dispatchEvent(new Event('timeupdate')));await act(async()=>document.querySelector('.persistent-podcast [aria-label="Forward 15 seconds"]').click());assert.equal(audio.currentTime,60);
  await act(async()=>render('two'));assert.equal(document.querySelector('.persistent-podcast__audio'),audio);assert.equal(audio.paused,false);assert.match(document.querySelector('.persistent-podcast__track').textContent,/one/);
  const panel=document.querySelector('audio:not(.persistent-podcast__audio)');await act(async()=>{await panel.play()});assert.equal(audio.paused,true);assert.ok(document.querySelector('.persistent-podcast'));await act(async()=>document.querySelector('#start').click());assert.equal(audio.paused,false);assert.equal(panel.paused,true);assert.match(audio.getAttribute('src'),/podcasts\/two\/audio/);
  await act(async()=>document.querySelector('[aria-label="Close player"]').click());assert.equal(audio.paused,true);assert.equal(audio.hasAttribute('src'),false);assert.equal(document.querySelector('.persistent-podcast'),null);assert.equal(document.body.classList.contains('has-persistent-podcast'),false);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('decorative waveform is static and does not download or analyze audio',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','Event']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 const savedFetch=globalThis.fetch;let requests=0;globalThis.fetch=()=>{requests++;throw Error('unexpected network request')};let current=20;
 const player={track:{id:'one',title:'Title'},playing:true,current,duration:100,rate:1,volume:1,muted:false,seek:n=>{current=n},toggle(){},toggleMute(){},setVolume(){},setRate(){}};
 const {SkipButton}=compile('src/features/persistent-podcast/SkipButton.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'en'})}});
 const {PublicPodcastPlayer}=compile('src/features/persistent-podcast/PublicPodcastPlayer.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./PodcastPlayer':{audioClock:n=>String(n),usePodcastPlayer:()=>player},'./SkipButton':{SkipButton},'./podcast-player.css':{}});
 const root=createRoot(document.getElementById('root'));try{await act(async()=>root.render(React.createElement(PublicPodcastPlayer,{id:'one',title:'Title'})));const wave=document.querySelector('.public-podcast-player__wave');assert.equal(wave.getAttribute('aria-hidden'),'true');assert.equal(wave.querySelectorAll('span').length,32);assert.equal(wave.querySelector('input'),null);const original=wave.innerHTML;player.current=60;await act(async()=>root.render(React.createElement(PublicPodcastPlayer,{id:'one',title:'Title'})));assert.equal(wave.innerHTML,original);assert.ok(document.querySelector('.public-podcast-player__timeline'));assert.equal(requests,0)}finally{await act(async()=>root.unmount());globalThis.fetch=savedFetch;dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
