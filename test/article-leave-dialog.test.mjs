import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('article leave dialog has an accessible description and centered responsive actions',()=>{
 const js=ts.transpileModule(readFileSync('src/features/administration/articles/ArticleLeaveDialog.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};
 new Function('require','module','exports',js)(require,mod,mod.exports);
 const markup=renderToStaticMarkup(React.createElement(mod.exports.ArticleLeaveDialog,{fa:true,busy:false,onStay(){},onDiscard(){},onSave(){}}));
 assert.match(markup,/aria-describedby="article-leave-description"/);assert.match(markup,/article-leave-dialog__actions/);assert.equal((markup.match(/<button/g)||[]).length,3);
 const css=readFileSync('src/features/administration/articles/article-create.css','utf8');assert.match(css,/article-leave-dialog__actions[^}]*justify-content:center/);assert.match(css,/article-drafts-list \.users-row[^}]*justify-content:flex-start/);
});
