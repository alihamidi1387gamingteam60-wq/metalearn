import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('account rows share their layout with or without a permitted detail link',()=>{
  const mocks={'next/link':{__esModule:true,default:({children,prefetch,...props})=>{void prefetch;return React.createElement('a',props,children)}},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null}};
  const js=ts.transpileModule(readFileSync('src/features/administration/AccountRow.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
  const record={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),record,record.exports);
  const props={name:'Podcast',label:'Details',subtitle:null,actions:React.createElement('button',null,'Action')};
  const owner=renderToStaticMarkup(React.createElement(record.exports.AccountRow,{...props,href:'/admin/podcasts/detail/id'}));
  const staff=renderToStaticMarkup(React.createElement(record.exports.AccountRow,props));
  assert.match(owner,/class="users-row__link"/);assert.match(owner,/href="\/admin\/podcasts\/detail\/id"/);assert.doesNotMatch(staff,/<a /);
  for(const html of [owner,staff]){assert.match(html,/class="users-row"/);assert.match(html,/class="users-identity"/);assert.match(html,/class="users-actions"/)}
});
