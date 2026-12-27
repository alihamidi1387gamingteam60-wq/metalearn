import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {JSDOM} from 'jsdom';
import ts from 'typescript';
const require=createRequire(import.meta.url);

test('shared internal tab links and buttons use the existing sheen and preserve selection and motion preferences',()=>{
 const js=ts.transpileModule(readFileSync('src/features/administration/AdminContentTabs.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};
 new Function('require','module','exports',js)(name=>name==='next/link'?{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)}:require(name),mod,mod.exports);
 const markup=renderToStaticMarkup(React.createElement(mod.exports.AdminContentTabs,{label:'Sections',active:'comments',tabs:[{id:'podcasts',href:'/admin/podcasts',label:'Podcasts'},{id:'comments',onSelect:()=>{},label:'Comments'}]}));
 const dom=new JSDOM(markup),link=dom.window.document.querySelector('a'),button=dom.window.document.querySelector('button');
 assert.ok(link.classList.contains('ui-button-sheen'));assert.ok(link.classList.contains('admin-content-tab'));assert.equal(link.getAttribute('href'),'/admin/podcasts');assert.equal(button.getAttribute('aria-pressed'),'true');assert.equal(button.type,'button');
 const css=readFileSync('src/app/globals.css','utf8');assert.match(css,/button:not\(\.auth-link\):not\(:disabled\):hover::after/);assert.match(css,/button:not\(\.auth-link\):not\(:disabled\):focus-visible::after/);assert.match(css,/\.ui-button-sheen:hover::after/);assert.match(css,/\.ui-button-sheen:focus-visible::after/);assert.match(css,/a\.ui-button-sheen,[\s\S]*?position: relative/);assert.match(css,/a\.ui-button-sheen,[\s\S]*?overflow: hidden/);assert.match(css,/@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.ui-button-sheen::after[\s\S]*?animation: none !important/);assert.doesNotMatch(css,/not\(\.admin-content-tab\)/);
 dom.window.close();
});
