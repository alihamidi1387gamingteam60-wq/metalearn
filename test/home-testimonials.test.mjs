import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('thoughts are an independent, localized section without counters',()=>{
 const content=compile('src/features/home-testimonials/content.ts'),sections=compile('src/config/sections.ts');
 const {Testimonials}=compile('src/features/home-testimonials/Testimonials.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./content':content,'./testimonials.css':{}});
 const html=renderToStaticMarkup(React.createElement(Testimonials));assert.match(html,/<section id="testimonials"/);assert.equal((html.match(/class="home-testimonials__row"/g)||[]).length,12);assert.equal((html.match(/aria-hidden="true"/g)||[]).length,13);assert.match(html,/data-spotlight=/);assert.match(html,/spotlight-base home-testimonials__rows spotlight-bright" aria-hidden="true"/);assert.doesNotMatch(html,/home-testimonials__stat|<strong/);assert.equal(new Set(content.testimonials.map(x=>x.fa)).size,content.testimonials.length);assert.ok(content.testimonials.every(x=>x.en&&x.fa));
 const ids=sections.HOME_SECTIONS.map(x=>x.id),index=ids.indexOf('testimonials');assert.equal(ids[index-1],'courses');assert.equal(ids[index+1],'categories');assert.equal(sections.HOME_SECTIONS[index].label.fa,'نظرات شما');assert.equal(sections.HOME_SECTIONS[index].label.en,'Your thoughts');
 const {SectionDots}=compile('src/components/ui/section-dots/SectionDots.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./section-dots.css':{}});const nav=renderToStaticMarkup(React.createElement(SectionDots,{sections:sections.HOME_SECTIONS,ariaLabel:{fa:'بخش‌ها',en:'Sections'}}));assert.match(nav,/href="#testimonials" data-section="testimonials"[^>]*>.*?نظرات شما/);assert.match(readFileSync('src/features/home-testimonials/testimonials.css','utf8'),/prefers-reduced-motion:reduce/);
});
test('shared spotlight follows the pointer and cleans up', async()=>{
 const {JSDOM}=await import('jsdom');const dom=new JSDOM('<div data-spotlight class="spotlight-area"><div class="spotlight-base"></div><div class="spotlight-base spotlight-bright" aria-hidden="true"></div></div>');const old={};for(const key of ['window','document','AbortController','requestAnimationFrame','cancelAnimationFrame']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}
 window.matchMedia=()=>({matches:false});let tick;globalThis.requestAnimationFrame=cb=>(tick=cb,1);globalThis.cancelAnimationFrame=()=>{};
 try{const el=document.querySelector('[data-spotlight]');el.getBoundingClientRect=()=>({left:10,top:20});const {initSpotlightText}=compile('src/features/about/spotlight-text.ts'),cleanup=initSpotlightText();el.dispatchEvent(new dom.window.MouseEvent('pointerenter',{clientX:90,clientY:70}));tick();assert.ok(el.classList.contains('spotlight-active'));assert.equal(el.style.getPropertyValue('--spotlight-x'),'80px');assert.equal(el.style.getPropertyValue('--spotlight-y'),'50px');el.dispatchEvent(new dom.window.MouseEvent('pointerleave'));assert.ok(!el.classList.contains('spotlight-active'));cleanup();assert.equal(el.dataset.spotlightReady,undefined)}finally{dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key]}
});
