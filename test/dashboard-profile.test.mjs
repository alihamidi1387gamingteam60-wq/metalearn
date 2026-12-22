import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

const nativeRequire = createRequire(import.meta.url);
const compile = file => ts.transpileModule(readFileSync(file, 'utf8'), {compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS}}).outputText;

test('profile saves name, avatar, or both and keeps a photo until a built-in avatar is selected', async () => {
  const dom = new JSDOM('<html lang="en"><body><div id="root"></div></body></html>', {url: 'http://localhost'});
  const original = {};
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event']) { original[name] = globalThis[name]; globalThis[name] = dom.window[name]; }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  let profile = {fullName:'Original Name', avatarId:null, avatarPhotoKey:'photo', emailStatus:'none'};
  const calls = [];
  let updated = null;
  const reactRequire = spec => {
    if (spec === '@/hooks/use-locale') return { useLocale: () => ({ language:'en', direction:'ltr' }) };
    if (spec === '@/features/auth/auth-ui-context') return { useAuthUI: () => ({profile, setAuthenticatedUser: user => { updated = user; }, clearAuthenticatedUser: () => {}}) };
    if (spec === '@/features/auth/auth-api') return {authPost: async (...args) => {calls.push(args);}, currentUser: async () => ({displayName:'Updated Name'}), AuthApiError: class extends Error {}};
    if (spec === '@/components/ui/toast/toast') return {showToast: () => {}};
    if (spec === '@/components/ui/avatar/AccountAvatar') return {AccountAvatar: () => React.createElement('span')};
    if (spec === '@/features/auth/components/ProfileEmailCard') return {ProfileEmailCard: () => null};
    if (spec === './dashboard-icons') return {DashboardIcon: () => null};
    if (spec === '@/features/auth/validation') return {isValidFullName: value => Array.from(value.trim()).length > 5 && Array.from(value.trim()).length <= 120};
    return nativeRequire(spec);
  };
  const record = {exports:{}};
  new Function('require','module','exports',compile('src/features/dashboard/DashboardProfile.tsx'))(reactRequire, record, record.exports);
  const root = createRoot(document.getElementById('root'));
  const render = async () => act(async () => root.render(React.createElement(record.exports.DashboardProfile)));
  const save = () => [...document.querySelectorAll('button')].find(button => button.textContent === 'Save changes');
  const input = () => document.getElementById('profile-display-name');
  const setName = async value => act(async () => { const node = input(); const key = Object.keys(node).find(key => key.startsWith('__reactProps$')); node[key].onChange({target:{value}}); });
  try {
    await render();
    assert.equal(save().disabled, true);
    assert.equal(document.querySelectorAll('input[name="avatar"]').length, 8);
    await act(async () => document.querySelector('input[name="avatar"][value="2"]').click());
    assert.equal(save().disabled, false);
    await act(async () => save().click());
    assert.deepEqual(calls.pop(), ['profile/settings', {avatarId:2}]);
    assert.ok(updated);
    await setName('Updated Name');
    assert.equal(save().disabled, false);
    await act(async () => save().click());
    assert.deepEqual(calls.pop(), ['profile/settings', {displayName:'Updated Name'}]);
    await setName('Updated Name');
    await act(async () => document.querySelector('input[name="avatar"][value="3"]').click());
    await act(async () => save().click());
    assert.deepEqual(calls.pop(), ['profile/settings', {displayName:'Updated Name', avatarId:3}]);
    await setName('short');
    assert.equal(save().disabled, true);
  } finally {
    await act(async () => root.unmount()); dom.window.close();
    for (const name of Object.keys(original)) globalThis[name] = original[name];
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
