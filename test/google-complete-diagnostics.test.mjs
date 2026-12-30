import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { createRoot } from 'react-dom/client';

class AuthApiError extends Error {
  constructor(status, stage, code) { super('failure'); this.status = status; this.stage = stage; this.code = code; }
}
function loadForm(failure) {
  const code = ts.transpileModule(readFileSync('src/features/auth/components/GoogleCompleteForm.tsx', 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const record = { exports: {} };
  const imports = {
    'react': React, 'react/jsx-runtime': jsxRuntime,
    'next/link': { default: ({ children, href }) => React.createElement('a', { href }, children) },
    '@/lib/navigation/guarded-navigation':{guardedPush:(r,h)=>r.push(h),guardedReplace:(r,h)=>r.replace(h)},'next/navigation': { useRouter: () => ({ replace() {}, refresh() {} }) },
    '@/components/ui/toast/toast': { showToast() {} },
    '@/features/auth/auth-ui-context': { useAuthUI: () => ({ setAuthenticatedUser() {} }) },
    '@/hooks/use-locale': { useLocale: () => ({ language: 'fa' }) },
    '@/features/auth/auth-api': { AuthApiError, authPost: async () => { throw failure; }, currentUser: async () => null }
  };
  new Function('require', 'module', 'exports', code)(name => { if (!(name in imports)) throw new Error(name); return imports[name]; }, record, record.exports);
  return record.exports.GoogleCompleteForm;
}

test('Google form shows safe local diagnostics without claiming the request expired', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000/google-complete' });
  const previous = { window: globalThis.window, document: globalThis.document, navigator: globalThis.navigator, act: globalThis.IS_REACT_ACT_ENVIRONMENT, env: process.env.NODE_ENV };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: dom.window });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  process.env.NODE_ENV = 'development';
  const root = createRoot(document.getElementById('root'));
  try {
    const Form = loadForm(new AuthApiError(400, 'request', 'INVALID_FLOW'));
    await act(async () => { root.render(React.createElement(Form)); });
    await act(async () => { document.querySelector('input[type=checkbox]').click(); });
    await act(async () => { document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
    const message = document.querySelector('[role=alert]').textContent;
    assert.match(message, /request \/ 400 \/ INVALID_FLOW/);
    assert.doesNotMatch(message, /زمان درخواست تمام شده/);
    const UntrustedForm = loadForm(new AuthApiError(500, 'request', 'PRIVATE_SECRET'));
    await act(async () => { root.render(React.createElement(UntrustedForm)); });
    await act(async () => { document.querySelector('input[type=checkbox]').click(); });
    await act(async () => { document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
    assert.doesNotMatch(document.querySelector('[role=alert]').textContent, /PRIVATE_SECRET/);
    process.env.NODE_ENV = 'production';
    const ProductionForm = loadForm(new AuthApiError(400, 'request', 'INVALID_FLOW'));
    await act(async () => { root.render(React.createElement(ProductionForm)); });
    await act(async () => { document.querySelector('input[type=checkbox]').click(); });
    await act(async () => { document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
    assert.doesNotMatch(document.querySelector('[role=alert]').textContent, /INVALID_FLOW|request|400/);
  } finally {
    await act(async () => root.unmount());
    for (const name of ['window', 'document', 'navigator']) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: previous[name] });
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous.act;
    if (previous.env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous.env;
    dom.window.close();
  }
});

test('login and registration share the same Google start control', () => {
  for (const name of ['LoginForm', 'RegisterForm']) {
    const source = readFileSync(`src/features/auth/components/${name}.tsx`, 'utf8');
    assert.match(source, /<GoogleButton\s*\/>/);
  }
  assert.match(readFileSync('src/features/auth/components/GoogleButton.tsx', 'utf8'), /href="\/api\/v1\/auth\/google"/);
});
