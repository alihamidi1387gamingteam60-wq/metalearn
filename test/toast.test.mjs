import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/components/ui/toast/toast.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { showToast } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('toast dispatch is safe without a browser and sends non-empty notification details', () => {
  assert.doesNotThrow(() => showToast('hello', 'success'));
  const previous = globalThis.window;
  const events = [];
  try {
    globalThis.window = { dispatchEvent: event => { events.push(event); return true; } };
    showToast('Saved', 'success');
    showToast(' ', 'error');
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'metalearn:toast');
    assert.deepEqual(events[0].detail, { message: 'Saved', kind: 'success' });
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test('draft saved notice follows same-origin navigation once and expires safely', async () => {
  const {queueArticleDraftSavedNotice,consumeArticleDraftSavedNotice}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const previous=globalThis.window,store=new Map();
  const location={href:'https://example.test/admin/articles',origin:'https://example.test',pathname:'/admin/articles',search:''};
  globalThis.window={location,sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k)}};
  try{
    queueArticleDraftSavedNotice('https://other.test/page');assert.equal(store.size,0);
    queueArticleDraftSavedNotice('/admin/users?view=all');assert.equal(store.size,1);
    location.pathname='/admin/users';location.search='?view=all';assert.equal(consumeArticleDraftSavedNotice(),true);assert.equal(consumeArticleDraftSavedNotice(),false);
    queueArticleDraftSavedNotice('/admin/users?view=all');location.pathname='/other';assert.equal(consumeArticleDraftSavedNotice(),false);assert.equal(store.size,0);
    queueArticleDraftSavedNotice('/other?view=all');const key=[...store.keys()][0],value=JSON.parse(store.get(key));value.time=Date.now()-61_000;store.set(key,JSON.stringify(value));assert.equal(consumeArticleDraftSavedNotice(),false);
    store.set('metalearn:article-draft-saved','{');assert.equal(consumeArticleDraftSavedNotice(),false);assert.equal(store.size,0);
    globalThis.window.sessionStorage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};assert.doesNotThrow(()=>queueArticleDraftSavedNotice('/other'));assert.equal(consumeArticleDraftSavedNotice(),false);
  }finally{if(previous===undefined)delete globalThis.window;else globalThis.window=previous}
});
