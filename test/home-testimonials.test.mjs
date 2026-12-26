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
 const html=renderToStaticMarkup(React.createElement(Testimonials));assert.match(html,/<section id="testimonials"/);assert.equal((html.match(/class="home-testimonials__row"/g)||[]).length,12);assert.equal(content.testimonialRowCount,6);assert.equal((html.match(/class="home-testimonials__sequence"/g)||[]).length,96);assert.match(html,/class="section-inner spotlight-area home-testimonials__spotlight"/);assert.match(html,/data-spotlight=/);assert.match(html,/spotlight-base home-testimonials__rows spotlight-bright" aria-hidden="true"/);assert.doesNotMatch(html,/home-testimonials__stat|<strong/);assert.equal(new Set(content.testimonials.map(x=>x.fa)).size,content.testimonials.length);assert.ok(content.testimonials.every(x=>x.en&&x.fa));
 const ids=sections.HOME_SECTIONS.map(x=>x.id),index=ids.indexOf('testimonials');assert.equal(ids[index-1],'metacasts');assert.equal(ids[index-2],'courses');assert.equal(ids[index+1],'categories');assert.equal(sections.HOME_SECTIONS[index].label.fa,'نظرات شما');assert.equal(sections.HOME_SECTIONS[index].label.en,'Your thoughts');
 const {SectionDots}=compile('src/components/ui/section-dots/SectionDots.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./section-dots.css':{}});const nav=renderToStaticMarkup(React.createElement(SectionDots,{sections:sections.HOME_SECTIONS,ariaLabel:{fa:'بخش‌ها',en:'Sections'}}));assert.match(nav,/href="#testimonials" data-section="testimonials"[^>]*>.*?نظرات شما/);assert.match(readFileSync('src/features/home-testimonials/testimonials.css','utf8'),/prefers-reduced-motion:reduce/);
});
test('shared spotlight follows the pointer and cleans up', async()=>{
 const {JSDOM}=await import('jsdom');const dom=new JSDOM('<div data-spotlight class="spotlight-area"><div class="spotlight-base"></div><div class="spotlight-base spotlight-bright" aria-hidden="true"></div></div>');const old={};for(const key of ['window','document','AbortController','requestAnimationFrame','cancelAnimationFrame']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}
 window.matchMedia=()=>({matches:false});let tick;globalThis.requestAnimationFrame=cb=>(tick=cb,1);globalThis.cancelAnimationFrame=()=>{};
 try{const el=document.querySelector('[data-spotlight]');el.getBoundingClientRect=()=>({left:10,top:20});const {initSpotlightText}=compile('src/components/ui/spotlight/spotlight-text.ts'),cleanup=initSpotlightText();el.dispatchEvent(new dom.window.MouseEvent('pointerenter',{clientX:90,clientY:70}));tick();assert.ok(el.classList.contains('spotlight-active'));assert.equal(el.style.getPropertyValue('--spotlight-x'),'80px');assert.equal(el.style.getPropertyValue('--spotlight-y'),'50px');el.dispatchEvent(new dom.window.MouseEvent('pointerleave'));assert.ok(!el.classList.contains('spotlight-active'));cleanup();assert.equal(el.dataset.spotlightReady,undefined)}finally{dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key]}
});

test('each repeating group covers the available width',()=>{
 const content=compile('src/features/home-testimonials/content.ts');const {repetitionsForWidth}=compile('src/features/home-testimonials/Testimonials.tsx',{'@/hooks/use-locale':{},'./content':content,'./testimonials.css':{}});
 for(const [row,sequence] of [[1920,510],[3840,500],[720,900],[1280,320],[0,0]]){const count=repetitionsForWidth(row,sequence);assert.ok(count>=1);if(sequence>0)assert.ok(count*sequence>=row);}
});
test('measures and resizes both spotlight layers together',async()=>{
 const {JSDOM}=await import('jsdom');const {act}=await import('react');const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'}),old={};for(const key of ['window','document','HTMLElement','ResizeObserver']){old[key]=globalThis[key];globalThis[key]=dom.window[key]}globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 let width=1900,notify,disconnected=false;globalThis.ResizeObserver=class{constructor(cb){notify=cb}observe(){}disconnect(){disconnected=true}};dom.window.HTMLElement.prototype.getBoundingClientRect=function(){return {width:this.classList.contains('home-testimonials__row')?width:500}};
 const content=compile('src/features/home-testimonials/content.ts'),{Testimonials}=compile('src/features/home-testimonials/Testimonials.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./content':content,'./testimonials.css':{}}),{createRoot}=await import('react-dom/client'),root=createRoot(document.getElementById('root'));
 try{await act(async()=>root.render(React.createElement(Testimonials)));const counts=()=>[...document.querySelectorAll('.home-testimonials__group')].map(group=>group.children.length);assert.ok(counts().every(n=>n===4));width=4000;await act(async()=>notify());assert.ok(counts().every(n=>n===8));width=400;await act(async()=>notify());assert.ok(counts().every(n=>n===1));await act(async()=>root.unmount());assert.equal(disconnected,true)}finally{dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key];delete globalThis.IS_REACT_ACT_ENVIRONMENT}
});

test('marquee uses a bounded container and loops right with identical groups',()=>{
 const css=readFileSync('src/features/home-testimonials/testimonials.css','utf8');
 assert.match(css,/animation:home-thoughts 55s linear infinite reverse/);assert.match(css,/@keyframes home-thoughts\s*\{\s*to\s*\{\s*transform:translateX\(-50%\)/);assert.match(css,/home-testimonials__spotlight::before/);assert.match(css,/padding:76px 9vw/);
 const content=compile('src/features/home-testimonials/content.ts'),{Testimonials}=compile('src/features/home-testimonials/Testimonials.tsx',{'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./content':content,'./testimonials.css':{}});
 const {JSDOM}=require('jsdom');const doc=new JSDOM(renderToStaticMarkup(React.createElement(Testimonials))).window.document;for(const track of doc.querySelectorAll('.home-testimonials__track')){const groups=track.querySelectorAll(':scope > .home-testimonials__group');assert.equal(groups.length,2);assert.equal(groups[0].textContent,groups[1].textContent);assert.equal(groups[1].getAttribute('aria-hidden'),'true')}
});
