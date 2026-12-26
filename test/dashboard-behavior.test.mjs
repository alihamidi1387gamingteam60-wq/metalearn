import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, extname } from 'node:path';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

// Compile the actual application modules with CSS and browser-inapplicable Next components stubbed.
const nativeRequire = createRequire(import.meta.url);
const cache = new Map();
let dashboardRoles = ['user'];
function load(filename) {
  const file = resolve(filename);
  if (cache.has(file)) return cache.get(file).exports;
  const source = readFileSync(file, 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const record = { exports: {} }; cache.set(file, record);
  const require = spec => {
    if (spec.endsWith('.css')) return {};
    if (spec === 'next/navigation') return { usePathname: () => '/dashboard', useRouter: () => ({push: () => {}}) };
    if (spec === 'next/image') return { default: function Image({ unoptimized, ...props }) { void unoptimized; return React.createElement('img', props); } };
    if (spec === 'next/link') return { default: function Link({ href, children, ...props }) { return React.createElement('a', {href, ...props}, children); } };
    if (spec === '@/features/auth/auth-ui-context') return { useAuthUI: () => ({ isSignedIn: true, profile: { roles: dashboardRoles, fullName: 'Example User', phone: '', email: 'person@example.test', emailStatus: 'unverified' }, signOut: async () => {} }) };
    if (spec === './ProfileContactAdd') return { ProfileContactAdd: () => React.createElement('div', { 'data-contact-add': '' }) };
    if (spec === '@/features/courses/components/CourseShowcase') return { CourseShowcase: () => null };
    if (spec.startsWith('@/') || spec.startsWith('.')) {
      const path = spec.startsWith('@/') ? resolve('src', spec.slice(2)) : resolve(dirname(file), spec);
      for (const candidate of [path, `${path}.ts`, `${path}.tsx`]) {
        if (existsSync(candidate) && extname(candidate) !== '') return load(candidate);
      }
      throw new Error(`Cannot resolve ${spec}`);
    }
    return nativeRequire(spec);
  };
  new Function('require', 'module', 'exports', output)(require, record, record.exports);
  return record.exports;
}

test('dashboard profile hides only the two requested navigation actions', async () => {
  const dom = new JSDOM('<!doctype html><html lang="fa" dir="rtl"><body><div id="root"></div></body></html>', { url: 'http://localhost' });
  const originals = {};
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLButtonElement']) { originals[name] = globalThis[name]; globalThis[name] = dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { ProfileEmailCard } = load('src/features/auth/components/ProfileEmailCard.tsx');
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => root.render(React.createElement(ProfileEmailCard, { showNavigation: false })));
    assert.equal(document.querySelector('a[href="/"]'), null);
    assert.equal([...document.querySelectorAll('button')].some(button => button.textContent.trim() === 'خروج'), false);
    assert.ok(document.querySelector('a[href="/verify-email"]'));
    assert.ok(document.querySelector('[data-contact-add]'));
    await act(async () => root.render(React.createElement(ProfileEmailCard)));
    assert.ok(document.querySelector('a[href="/"]'));
    assert.ok([...document.querySelectorAll('button')].some(button => button.textContent.trim() === 'خروج'));
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    for (const name of Object.keys(originals)) globalThis[name] = originals[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});


test('mobile dashboard menu toggles accessible expanded state and retains navigation', async () => {
  const dom = new JSDOM('<!doctype html><html lang="fa" dir="rtl"><body><div id="root"></div></body></html>', { url: 'http://localhost' });
  const originals = {};
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLButtonElement']) { originals[name] = globalThis[name]; globalThis[name] = dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { DashboardShell } = load('src/features/dashboard/DashboardShell.tsx');
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => root.render(React.createElement(DashboardShell, null, 'content')));
    const toggle = document.querySelector('.dashboard-menu-toggle');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.getAttribute('aria-controls'), 'dashboard-menu');
    assert.ok(document.querySelector('#dashboard-menu a[href="/dashboard/profile"]'));
    await act(async () => toggle.click());
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(document.querySelector('.dashboard-sidebar.is-menu-open'));
    await act(async () => toggle.click());
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    for (const name of Object.keys(originals)) globalThis[name] = originals[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});

test('dashboard admin link is last and appears only for owner or admin', async () => {
  const dom = new JSDOM('<!doctype html><html lang="fa" dir="rtl"><body><div id="root"></div></body></html>', { url: 'http://localhost' });
  const originals = {};
  for (const name of ['window','document','HTMLElement','HTMLButtonElement']) { originals[name]=globalThis[name];globalThis[name]=dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const {DashboardShell}=load('src/features/dashboard/DashboardShell.tsx');const root=createRoot(document.getElementById('root'));
  try {
    for(const [roles,expected] of [[['user'],false],[['user','admin'],true],[['user','owner'],true]]) {
      dashboardRoles=roles;await act(async()=>root.render(React.createElement(DashboardShell,null,'content')));
      const nav=document.querySelector('#dashboard-menu .dashboard-nav');const link=nav.querySelector('a[href="/admin"]');
      assert.equal(!!link,expected);if(link){assert.equal(nav.lastElementChild,link);assert.equal(link.textContent,'پنل ادمین');}
      assert.equal(!!nav.querySelector('a[href="/dashboard/notifications"]'),false);assert.equal(!!document.querySelector('.dashboard-toolbar a[href="/dashboard/notifications"]'),false);
    }
    dashboardRoles=['user','teacher'];await act(async()=>root.render(React.createElement(DashboardShell,null,'content')));assert.equal(document.querySelector('#dashboard-menu a[href="/dashboard/notifications"]'),null);assert.equal(document.querySelector('#dashboard-menu a[href="/admin"]'),null);
  } finally {dashboardRoles=['user'];await act(async()=>root.unmount());dom.window.close();for(const name of Object.keys(originals))globalThis[name]=originals[name];delete globalThis.IS_REACT_ACT_ENVIRONMENT;}
});

test('session confirmation opens as a modal and escape or cancel does not sign out', async () => {
  const dom = new JSDOM('<!doctype html><html lang="fa" dir="rtl"><body><div id="root"></div></body></html>', { url: 'http://localhost' });
  const originals = {};
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLDialogElement', 'Element', 'CustomEvent', 'fetch']) { originals[name] = globalThis[name]; if (name !== 'fetch') globalThis[name] = dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const date = new Date().toISOString(); let posts = 0;
  globalThis.fetch = async (url, options) => {
    if (options?.method === 'POST') posts++;
    const data = String(url).endsWith('/sessions') ? { sessions: [
      { id:'current', current:true, userAgent:null, createdAt:date, lastRefreshAt:date, expiresAt:date },
      { id:'other', current:false, userAgent:null, createdAt:date, lastRefreshAt:date, expiresAt:date }
    ] } : { hasPassword:false };
    return { ok:true, status:200, async json() { return { data }; } };
  };
  const { DashboardSecurity } = load('src/features/dashboard/DashboardSecurity.tsx');
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => { root.render(React.createElement(DashboardSecurity)); });
    const trigger = document.querySelector('.dashboard-security__session:not(.is-current) button');
    assert.ok(trigger);
    await act(async () => trigger.click());
    let dialog = document.querySelector('dialog[role=alertdialog]');
    assert.equal(dialog.open, true); assert.equal(dialog.getAttribute('aria-modal'), 'true');
    assert.equal(document.activeElement.textContent, 'انصراف');
    await act(async () => dialog.dispatchEvent(new dom.window.Event('cancel', { bubbles:false, cancelable:true })));
    assert.equal(document.querySelector('dialog'), null); assert.equal(document.activeElement, trigger); assert.equal(posts, 0);
    await act(async () => document.querySelector('.dashboard-security__header button').click());
    dialog = document.querySelector('dialog'); assert.match(dialog.textContent, /همه نشست‌های دیگر/);
    await act(async () => dialog.querySelector('.auth-secondary').click());
    assert.equal(document.querySelector('dialog'), null); assert.equal(posts, 0);
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    for (const name of Object.keys(originals)) globalThis[name] = originals[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});

test('Google account can set first password using two fields and then sees the change form', async () => {
  const dom = new JSDOM('<!doctype html><html lang="fa" dir="rtl"><body><div id="root"></div></body></html>', { url: 'http://localhost' });
  const originals = {};
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement', 'Element', 'CustomEvent', 'Event', 'fetch']) {
    originals[name] = globalThis[name]; if (name !== 'fetch') globalThis[name] = dom.window[name];
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let hasPassword = false; const posts = [];
  globalThis.fetch = async (url, options) => {
    const path = String(url); let data;
    if (path.endsWith('/security/sessions')) data = { sessions: [] };
    else if (path.endsWith('/security/password')) data = { hasPassword, canSetPassword: !hasPassword };
    else if (path.endsWith('/csrf')) data = { csrfToken: 'T'.repeat(43) };
    else if (path.endsWith('/security/password/initial') && options?.method === 'POST') { posts.push(JSON.parse(options.body)); hasPassword = true; data = { changed: true }; }
    else throw new Error('Unexpected request');
    return { ok: true, status: 200, async json() { return { data }; } };
  };
  const { DashboardSecurity } = load('src/features/dashboard/DashboardSecurity.tsx');
  const root = createRoot(document.getElementById('root'));
  try {
    await act(async () => { root.render(React.createElement(DashboardSecurity)); });
    assert.match(document.getElementById('security-password-title').textContent, /ساخت رمز/);
    assert.equal(document.querySelector('#security-current-password'), null);
    assert.ok(document.querySelector('#security-new-password'));
    assert.ok(document.querySelector('#security-repeat-password'));
    const setValue = (input, value) => {
      const propsKey = Object.keys(input).find(key => key.startsWith('__reactProps$'));
      assert.ok(propsKey); input[propsKey].onChange({ target: { value } });
    };
    await act(async () => { setValue(document.querySelector('#security-new-password'), 'Strong password 123'); });
    await act(async () => { setValue(document.querySelector('#security-repeat-password'), 'Strong password 123'); });
    const form = document.querySelector('.dashboard-security__form');
    assert.equal(form.querySelector('button[type=submit]').disabled, false);
    await act(async () => { form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
    assert.deepEqual(posts, [{ newPassword: 'Strong password 123', confirmPassword: 'Strong password 123' }]);
    assert.match(document.getElementById('security-password-title').textContent, /تغییر رمز/);
    assert.ok(document.querySelector('#security-current-password'));
    assert.equal(document.querySelector('#security-new-password').value, '');
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    for (const name of Object.keys(originals)) globalThis[name] = originals[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
