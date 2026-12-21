import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/components/ui/reveal/scroll-reveal.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;

test('scroll reveal animates both entry and exit and cleans up', async () => {
  let notify, disconnected = false;
  const calls = [];
  class FakeElement { animate(frames, options) { calls.push({ frames, options }); return { cancel() {}, addEventListener() {} }; } }
  class FakeObserver {
    constructor(callback) { notify = callback; }
    observe() {}
    unobserve() {}
    disconnect() { disconnected = true; }
  }
  const el = new FakeElement();
  el.dataset = { reveal: 'start' };
  el.hasAttribute = name => name === 'data-reveal';
  el.querySelectorAll = () => [];
  globalThis.Element = FakeElement;
  globalThis.IntersectionObserver = FakeObserver;
  globalThis.window = { IntersectionObserver: FakeObserver, matchMedia: () => ({ matches: false }) };
  globalThis.document = { documentElement: { dir: 'rtl', clientWidth: 1000 } };
  globalThis.getComputedStyle = () => ({ opacity: '1', translate: 'none' });
  const { initScrollReveal } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const cleanup = initScrollReveal({ querySelectorAll: () => [el] });
  notify([{ target: el, isIntersecting: true }]);
  assert.equal(el.dataset.revealState, 'in');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].frames[0].opacity, 0);
  assert.equal(calls[0].frames[0].translate, '56px 0');
  assert.equal('filter' in calls[0].frames[0], false);
  notify([{ target: el, isIntersecting: false }]);
  assert.equal(el.dataset.revealState, undefined);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].frames[1].opacity, 0);
  document.documentElement.clientWidth = 499;
  notify([{ target: el, isIntersecting: true }]);
  notify([{ target: el, isIntersecting: false }]);
  assert.equal(calls[3].frames[1].translate, '6px 0');
  document.documentElement.dir = 'ltr';
  notify([{ target: el, isIntersecting: true }]);
  notify([{ target: el, isIntersecting: false }]);
  assert.equal(calls[5].frames[1].translate, '-6px 0');
  document.documentElement.clientWidth = 599;
  notify([{ target: el, isIntersecting: true }]);
  notify([{ target: el, isIntersecting: false }]);
  assert.equal(calls[7].frames[1].translate, '-6px 0');
  document.documentElement.clientWidth = 600;
  notify([{ target: el, isIntersecting: true }]);
  notify([{ target: el, isIntersecting: false }]);
  assert.equal(calls[9].frames[1].translate, '-56px 0');
  cleanup();
  assert.equal(disconnected, true);
});
