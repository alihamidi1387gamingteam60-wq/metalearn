import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const nativeRequire = createRequire(import.meta.url);
const code = ts.transpileModule(readFileSync('src/components/ui/avatar/AccountAvatar.tsx', 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
test('broken photo falls back safely and a new photo is attempted', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  const previous = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
  const record = { exports: {} };
  const require = spec => spec === 'next/image' ? { default: ({ unoptimized, ...props }) => { void unoptimized; return React.createElement('img', props); } }
    : spec === '@/components/ui/icon/Icon' ? { Icon: () => React.createElement('svg', { 'data-fallback': '' }) } : nativeRequire(spec);
  new Function('require', 'module', 'exports', code)(require, record, record.exports);
  const root = createRoot(document.getElementById('root'));
  const key1 = '11111111-1111-4111-8111-111111111111', key2 = '22222222-2222-4222-8222-222222222222';
  const render = (key, avatarId = null) => act(async () => root.render(React.createElement(record.exports.AccountAvatar, { avatarId, avatarPhotoKey: key })));
  try {
    await render(key1); assert.match(document.querySelector('img').getAttribute('src'), new RegExp(key1));
    await act(async () => document.querySelector('img').dispatchEvent(new dom.window.Event('error')));
    assert.ok(document.querySelector('[data-fallback]')); assert.equal(document.querySelector('img'), null);
    await render(key2); assert.match(document.querySelector('img').getAttribute('src'), new RegExp(key2));
    await act(async () => document.querySelector('img').dispatchEvent(new dom.window.Event('error')));
    await render(key2, 3); assert.match(document.querySelector('img').getAttribute('src'), /avatar-3\.png/);
    await render(null, 2); assert.match(document.querySelector('img').getAttribute('src'), /avatar-2\.png/);
  } finally { await act(async () => root.unmount()); dom.window.close(); Object.assign(globalThis, previous); delete globalThis.IS_REACT_ACT_ENVIRONMENT; }
});
