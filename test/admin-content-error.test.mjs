import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('illustrated content error has an accessible retry and distinguishes empty content',()=>{
 const mocks={'@/features/dashboard/dashboard-icons':{DashboardIcon:({name})=>React.createElement('svg',{'data-icon':name})}};
 const code=ts.transpileModule(readFileSync('src/features/administration/AdminContentEmpty.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};
 new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);
 const Component=mod.exports.AdminContentEmpty,props={icon:'article',title:'Unavailable',description:'Check permission',retryLabel:'Retry'};
 const error=renderToStaticMarkup(React.createElement(Component,{...props,onRetry:()=>{}}));assert.match(error,/role="alert"/);assert.match(error,/data-icon="article"/);assert.match(error,/<button type="button">Retry<\/button>/);assert.match(error,/Check permission/);
 const empty=renderToStaticMarkup(React.createElement(Component,props));assert.doesNotMatch(empty,/role="alert"|<button/);
});
