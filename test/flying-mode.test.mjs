import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const compile=path=>ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const engine={exports:{}};new Function('exports','module',compile('src/features/error-game/flier.ts'))(engine.exports,engine);
test('switching potato and flying elephant only redraws, preserving active or paused state and score',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};
 for(const key of ['window','document','HTMLElement','localStorage','requestAnimationFrame','cancelAnimationFrame']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 let language='fa',marks=[];const c={fillRect(...args){marks.push(args.join(','))},save(){},restore(){},translate(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},closePath(){},fill(){},ellipse(...args){marks.push(args.join(','))}};dom.window.HTMLCanvasElement.prototype.getContext=()=>c;
 const mocks={'@/hooks/use-locale':{useLocale:()=>({language})},'./flier':engine.exports,'./flying-game.css':{}};
 const record={exports:{}};new Function('require','module','exports',compile('src/features/error-game/FlyingGame.tsx'))(name=>name in mocks?mocks[name]:require(name),record,record.exports);
 const root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(record.exports.default)));assert.equal(document.querySelector('#flying-title').textContent,'پرواز یک قهرمان');assert.equal(document.querySelector('.flying-game__challenge').textContent,'رسیدن به امتیاز ۱۹۸ غیر ممکنه!');const mode=document.querySelector('.flying-game__mode button');assert.equal(mode.getAttribute('aria-pressed'),'false');const first=marks.join('|');marks=[];await act(async()=>mode.click());assert.notEqual(marks.join('|'),first);assert.equal(mode.getAttribute('aria-pressed'),'true');assert.match(mode.getAttribute('aria-label'),/فیل پرنده/);
 await act(async()=>document.querySelector('.flying-game__overlay button').click());assert.equal(document.querySelector('.flying-game__overlay'),null);const score=document.querySelector('.flying-game__info div').textContent;await act(async()=>mode.click());assert.equal(document.querySelector('.flying-game__info div').textContent,score);assert.equal(document.querySelector('.flying-game__overlay'),null);
 await act(async()=>document.querySelector('.flying-game__actions button').click());marks=[];await act(async()=>mode.click());assert.ok(marks.length);assert.ok(document.querySelector('.flying-game__overlay')); language='en';await act(async()=>root.render(React.createElement(record.exports.default)));assert.equal(document.querySelector('.flying-game__challenge').textContent,'Reaching a score of 198 is impossible!');assert.match(mode.getAttribute('aria-label'),/flying elephant/);
 }finally{await act(async()=>root.unmount());dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});
