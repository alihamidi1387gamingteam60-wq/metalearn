import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('header theme control sits beside logo and has no language toggle',()=>{
 const mocks={'next/link':{default:({href,children,...props})=>React.createElement('a',{href,...props},children)},'@/components/brand/BrandLogo':{BrandLogo:()=>React.createElement('a',{className:'brand'},'logo')},'@/components/ui/icon/Icon':{Icon:()=>null},'@/config/sections':{HOME_SECTIONS:[]},'./AccountMenu':{AccountMenu:()=>null},'@/features/auth/auth-ui-context':{useAuthUI:()=>({isSignedIn:true})},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'./nav-scribble.css':{},'./header-actions.css':{}};
 const {SiteHeader}=compile('src/components/layout/SiteHeader.tsx',mocks),html=renderToStaticMarkup(React.createElement(SiteHeader)),dom=new JSDOM(html),brand=dom.window.document.querySelector('.nav-brand');assert.ok(brand.querySelector('.brand'));assert.ok(brand.querySelector('#openTheme'));assert.equal(dom.window.document.querySelector('#languageToggle'),null);dom.window.close();
 for(const file of ['src/features/administration/AdminWorkspace.tsx','src/features/dashboard/DashboardShell.tsx'])assert.doesNotMatch(readFileSync(file,'utf8'),/languageToggle|تغییر زبان/);
 assert.doesNotMatch(readFileSync('src/features/home-podcasts/latest-podcasts.css','utf8'),/metacast-spark|latest-podcasts__listen::after/);assert.match(readFileSync('src/app/globals.css','utf8'),/ui-button-sheen/);
});
test('theme control opens, applies selected theme, and closes without language controls',()=>{
 const dom=new JSDOM('<!doctype html><html lang="fa" dir="rtl" data-theme="js"><body><button id="openTheme">Theme</button><div id="dialogBackdrop" hidden></div><section id="themeDialog" hidden><button id="closeTheme">Close</button><button class="preset" data-preset="java">Java</button></section></body></html>'),old={};for(const key of ['window','document','HTMLElement','HTMLButtonElement','Element','AbortController','CustomEvent','getComputedStyle']){old[key]=globalThis[key];globalThis[key]=key==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[key]}
 const events=compile('src/lib/events.ts'),themes=compile('src/features/theme/themes.ts'),{initTheme}=compile('src/features/theme/theme.ts',{'@/lib/events':events,'./themes':themes});
 try{const cleanup=initTheme(),button=document.getElementById('openTheme');button.focus();button.click();assert.equal(document.getElementById('themeDialog').hidden,false);document.querySelector('[data-preset=java]').click();assert.equal(document.documentElement.dataset.theme,'java');assert.equal(document.querySelector('[data-preset=java]').getAttribute('aria-pressed'),'true');document.getElementById('closeTheme').click();assert.equal(document.getElementById('themeDialog').hidden,true);assert.equal(document.activeElement,button);assert.equal(document.documentElement.lang,'fa');assert.equal(document.documentElement.dir,'rtl');cleanup()}finally{dom.window.close();for(const key of Object.keys(old))globalThis[key]=old[key]}
});
test('both panels use the shared palette mark without a tile',()=>{
 const {Icon}=compile('src/components/ui/icon/Icon.tsx',{'./icon.css':{}}),markup=renderToStaticMarkup(React.createElement(Icon,{name:'palette'})),dom=new JSDOM(markup);assert.equal(dom.window.document.querySelectorAll('.palette-icon i').length,3);assert.equal(dom.window.document.querySelector('.palette-icon').getAttribute('aria-hidden'),'true');dom.window.close();
 for(const file of ['src/features/administration/AdminWorkspace.tsx','src/features/dashboard/DashboardShell.tsx']){const source=readFileSync(file,'utf8');assert.match(source,/className="dashboard-toolbar__theme"/);assert.match(source,/getElementById\('openTheme'\)\?\.click\(\)/);assert.match(source,/<Icon name="palette"\s*\/>/);assert.doesNotMatch(source,/<Icon name="gear"/)}
 assert.match(readFileSync('src/app/globals.css','utf8'),/\.palette-icon i\{[^}]*background:currentColor/);assert.match(readFileSync('src/features/dashboard/dashboard.css','utf8'),/button\.dashboard-toolbar__theme:not\(:disabled\):hover \{ background:transparent;/);
});

test('Go is the server-rendered default theme',()=>{const themes=compile('src/features/theme/themes.ts');assert.equal(themes.DEFAULT_THEME_ID,'go');assert.equal(themes.DEFAULT_THEME.id,'go');assert.equal(themes.themeVariables(themes.DEFAULT_THEME)['--accent'],'#00ADD8');assert.match(readFileSync('src/app/layout.tsx','utf8'),/data-theme=\{DEFAULT_THEME.id\}/)});
