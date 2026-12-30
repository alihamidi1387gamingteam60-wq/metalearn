import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('article images keep a rectangular, uncropped responsive frame in editor, detail and cover preview',()=>{
 for(const [file,selector] of [
  ['src/features/administration/articles/article-editor.css','.article-editor__content img'],
  ['src/features/administration/articles/article-review.css','.article-detail__cover'],
 ]){
  const css=readFileSync(file,'utf8');
  const rule=css.slice(css.indexOf(selector)+selector.length).match(/^\s*\{([^}]+)\}/)?.[1];
  assert.ok(rule,selector);assert.match(rule,/width:\s*100%/);assert.match(rule,/max-width:\s*720px/);assert.match(rule,/aspect-ratio:\s*16\s*\/\s*9/);assert.match(rule,/object-fit:\s*contain/);
 }
 const preview=readFileSync('src/features/administration/articles/article-create.css','utf8');
 assert.match(preview,/\.article-create__thumbnail\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9/);
 assert.match(preview,/\.article-create__thumbnail img\s*\{[^}]*object-fit:\s*contain/);
 const detail=readFileSync('src/features/administration/articles/article-review.css','utf8');
 assert.match(detail,/\.article-detail__meta\s*\{[^}]*grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/);
});
