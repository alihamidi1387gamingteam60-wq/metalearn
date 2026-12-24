import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(path,mocks){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('old inbox links redirect to management, preserving and encoding the detail id',async()=>{
 const mocks={'next/navigation':{redirect:path=>{throw Error(path)}}};const list=load('src/app/dashboard/notifications/page.tsx',mocks),detail=load('src/app/dashboard/notifications/[id]/page.tsx',mocks);
 assert.throws(()=>list.default(),/\/admin\/notifications/);await assert.rejects(detail.default({params:Promise.resolve({id:'a/b'})}),error=>error.message==='/admin/notifications/a%2Fb');
});
test('notification surfaces share the workspace sheen and reduced-motion safe ring treatment',()=>{
 const css=readFileSync('src/features/dashboard/dashboard.css','utf8'),detail=readFileSync('src/features/notifications/NotificationDetailPage.tsx','utf8'),admin=readFileSync('src/features/administration/administration.css','utf8'),notification=readFileSync('src/features/notifications/notifications.css','utf8');
 assert.match(css,/:is\([^\n]*\.admin-detail-field[^\n]*\.notification-detail__meta > div[^\n]*\.notification-detail__body\)::after/);assert.match(css,/@media \(hover:hover\) and \(prefers-reduced-motion:no-preference\)/);assert.match(detail,/notification-detail admin-card-rings/);assert.match(admin,/\.admin-card-rings::before[^\n]*left:-76px; bottom:-160px/);assert.match(notification,/radial-gradient\(circle at 100% 0%/);
});
