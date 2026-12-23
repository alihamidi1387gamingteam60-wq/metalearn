import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('starting a podcast pauses only the other podcast players',async()=>{
  const dom=new JSDOM('<div id="root"></div>'),old={};for(const key of ['window','document','HTMLElement','HTMLMediaElement','Event']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const js=ts.transpileModule(readFileSync('src/features/administration/podcasts/PodcastAudio.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;const record={exports:{}};new Function('require','module','exports',js)(require,record,record.exports);
  const root=createRoot(document.getElementById('root'));let callback=0,paused=0;
  try{await act(async()=>root.render(React.createElement('div',null,React.createElement(record.exports.PodcastAudio,{id:'one',onPlay:()=>callback++}),React.createElement(record.exports.PodcastAudio,{id:'two'}),React.createElement('audio',{id:'other'}))));
    const [first,second,other]=document.querySelectorAll('audio');Object.defineProperty(first,'paused',{value:false});Object.defineProperty(second,'paused',{value:false});Object.defineProperty(other,'paused',{value:false});first.pause=()=>{throw Error('current player paused')};second.pause=()=>paused++;other.pause=()=>{throw Error('unrelated media paused')};
    await act(async()=>first.dispatchEvent(new Event('play')));assert.equal(paused,1);assert.equal(callback,1);
  }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
