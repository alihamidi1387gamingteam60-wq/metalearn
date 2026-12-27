import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);

test('shared comment presentation accepts domain copy and truthfully indicates unavailable functionality',()=>{
 const js=ts.transpileModule(readFileSync('src/components/ui/comments/CommentsSection.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name.endsWith('.css')?{}:require(name),mod,mod.exports);
 for(const [fa,copy] of [[true,'اولین نظر دهنده پادکست باش !'],[false,'Be the first to comment on this article!']]){
  const dom=new JSDOM(renderToStaticMarkup(React.createElement(mod.exports.CommentsSection,{fa,firstMessage:copy}))),doc=dom.window.document,section=doc.querySelector('section'),button=doc.querySelector('button');
  assert.equal(section.dir,fa?'rtl':'ltr');assert.equal(doc.getElementById(section.getAttribute('aria-labelledby')).tagName,'H2');assert.equal(button.disabled,true);assert.ok(doc.getElementById(button.getAttribute('aria-describedby')));assert.match(section.textContent,fa?/هنوز فعال نشده/:/not available yet/);assert.ok(section.textContent.includes(copy));dom.window.close();
 }
 const css=readFileSync('src/components/ui/comments/comments-section.css','utf8');assert.match(css,/var\(--comments-panel-bg,var\(--page-bg\)\)/);assert.match(css,/@media\(max-width:420px\)/);assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b/i);
});
