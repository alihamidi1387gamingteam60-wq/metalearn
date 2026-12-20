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
