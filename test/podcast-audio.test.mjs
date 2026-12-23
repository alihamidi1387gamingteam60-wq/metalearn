import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('shared player uses real media state, seeks, and pauses other players',async()=>{
  const dom=new JSDOM('<div id="root"></div>'),old={};for(const key of ['window','document','HTMLElement','HTMLMediaElement','HTMLInputElement','Event','MouseEvent']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const js=ts.transpileModule(readFileSync('src/components/ui/audio-player/AudioPlayer.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};const mocks={'@/hooks/use-locale':{useLocale:()=>({language:'en'})},'./audio-player.css':{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const root=createRoot(document.getElementById('root'));let paused=0;
  try{await act(async()=>root.render(React.createElement('div',null,React.createElement(record.exports.AudioPlayer,{src:'/one.mp3',label:'One'}),React.createElement(record.exports.AudioPlayer,{src:'/two.mp3',label:'Two'}),React.createElement('audio',{id:'other'}),React.createElement(record.exports.AudioPlayer,{src:'/wide.mp3',label:'Wide',variant:'wide'}))));
    const [first,second,other,wide]=document.querySelectorAll('audio');Object.defineProperty(first,'paused',{value:false});Object.defineProperty(first,'duration',{value:120});Object.defineProperty(second,'paused',{value:false});Object.defineProperty(other,'paused',{value:false});first.pause=()=>{throw Error('current player paused')};second.pause=()=>paused++;other.pause=()=>{throw Error('unrelated media paused')};
    await act(async()=>{first.dispatchEvent(new Event('loadedmetadata'));first.dispatchEvent(new Event('play'))});assert.equal(paused,1);
    const group=document.querySelector('[aria-label="One"]');assert.ok(group.querySelector('[aria-label="Pause"]'));const slider=group.querySelector('[aria-label="Playback position"]');assert.equal(slider.max,'120');
    await act(async()=>group.querySelector('[aria-label="Forward 15 seconds"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(first.currentTime,15);
    await act(async()=>group.querySelector('[aria-label="Back 15 seconds"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(first.currentTime,0);
    await act(async()=>{first.currentTime=41;first.dispatchEvent(new Event('timeupdate'))});assert.match(slider.getAttribute('aria-valuetext'),/0:41 of 2:00/);
    const wideGroup=document.querySelector('[aria-label="Wide"]');assert.equal(wideGroup.querySelectorAll('.audio-player__wave span').length,21);assert.equal(wideGroup.querySelector('.audio-player__wave').getAttribute('aria-hidden'),'true');assert.equal(group.querySelector('.audio-player__wave'),null);await act(async()=>wideGroup.querySelector('.audio-player__speed').dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.deepEqual([...wideGroup.querySelectorAll('.audio-player__speed-menu button')].map(button=>button.textContent),['2','1.5','1.25','1','0.75','0.5','0.25']);await act(async()=>[...wideGroup.querySelectorAll('.audio-player__speed-menu button')].find(button=>button.textContent==='1.25').dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(wide.playbackRate,1.25);assert.equal(wideGroup.querySelector('.audio-player__speed-menu'),null);
    await act(async()=>{first.dispatchEvent(new Event('pause'))});assert.ok(group.querySelector('[aria-label="Play"]'));
  }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
