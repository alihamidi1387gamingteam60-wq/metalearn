import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('home navigation and sections omit about while retaining testimonials spotlight',()=>{
 const {HOME_SECTIONS,sectionTitle}=compile('src/config/sections.ts');assert.deepEqual(HOME_SECTIONS.slice(0,3).map(x=>x.id),['home','courses','metacasts']);assert.equal(HOME_SECTIONS.some(x=>x.id==='about'),false);
 const mocks={'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/features/courses/components/CourseShowcase':{CourseShowcase:()=>null},'@/components/ui/section-title/SectionTitle':{SectionTitle:()=>null},'@/config/sections':{sectionTitle},'@/features/home-testimonials/Testimonials':{Testimonials:()=>React.createElement('section',{id:'testimonials','data-spotlight':''})},'@/features/home-podcasts/LatestPodcasts':{LatestPodcasts:()=>null}};
 const {PortfolioSections}=compile('src/app/_components/PortfolioSections.tsx',mocks);const html=renderToStaticMarkup(React.createElement(PortfolioSections));assert.doesNotMatch(html,/about|globe/i);assert.match(html,/id="courses"/);assert.match(html,/id="testimonials" data-spotlight/);assert.equal(existsSync('src/features/about/globe-mesh.ts'),false);assert.doesNotMatch(readFileSync('src/app/_components/PortfolioEffects.tsx','utf8'),/initGlobeMesh|features\/about/);assert.match(readFileSync('src/app/_components/PortfolioEffects.tsx','utf8'),/components\/ui\/spotlight\/spotlight-text/);
});
