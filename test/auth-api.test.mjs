import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/features/auth/auth-api.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { authPost, currentUser, AuthApiError } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('auth requests obtain CSRF and use only relative same-origin URLs', async () => {
  const original = globalThis.fetch, calls = [];
  try {
    globalThis.fetch = async (url, options) => {
      calls.push([url, options]);
      return new Response(JSON.stringify(calls.length === 1 ? { data: { csrfToken: 'A'.repeat(43) } } : { data: { user: { id: 'u', displayName: 'User' } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    const result = await authPost('login', { identifier: 'person@example.test', password: 'test' });
    assert.equal(result.data.user.id, 'u');
    assert.equal(calls[0][0], '/api/v1/auth/csrf'); assert.equal(calls[1][0], '/api/v1/auth/login');
    assert.equal(calls[1][1].credentials, 'same-origin'); assert.equal(calls[1][1].headers['X-CSRF-Token'], 'A'.repeat(43));
  } finally { globalThis.fetch = original; }
});
test('auth failures never create a success value and session lookup fails closed', async () => {
  const original = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async () => ++calls === 1 ? new Response(JSON.stringify({ data: { csrfToken: 'B'.repeat(43) } }), { status: 200 }) : new Response('', { status: 401 });
    await assert.rejects(authPost('login', {}), error => error instanceof AuthApiError && error.status === 401);
    globalThis.fetch = async url => url === '/api/v1/auth/csrf' ? new Response(JSON.stringify({ data: { csrfToken: 'D'.repeat(43) } }), { status: 200 }) : new Response('', { status: 401 });
    assert.equal(await currentUser(), null);
    globalThis.fetch = async () => new Response(JSON.stringify({ data: { user: { id: 3 } } }), { status: 200 });
    await assert.rejects(currentUser(), AuthApiError);
  } finally { globalThis.fetch = original; }
});

test('session hydration accepts only the current server response', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User', createdAt: '2026-12-20T20:29:00.123000', avatarId: 4, email: 'person@example.test', phone: null, emailVerified: true, phoneVerified: false } } }), { status: 200 });
    assert.deepEqual(await currentUser(), { roles: [], createdAt: '2026-12-20T20:29:00.123000', id: 'u', displayName: 'User', avatarId: 4, avatarPhotoKey: null, email: 'person@example.test', phone: null, emailVerified: true, phoneVerified: false });
  } finally { globalThis.fetch = original; }
});

test('auth failures report safe request stage and status without exposing input', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('', { status: 403 });
    await assert.rejects(authPost('register', { password: 'private' }), error => error instanceof AuthApiError && error.stage === 'csrf' && error.status === 403 && !error.message.includes('private'));
    let calls = 0;
    globalThis.fetch = async () => ++calls === 1 ? new Response(JSON.stringify({ data: { csrfToken: 'C'.repeat(43) } }), { status: 200 }) : new Response('', { status: 404 });
    await assert.rejects(authPost('register', {}), error => error instanceof AuthApiError && error.stage === 'request' && error.status === 404);
    globalThis.fetch = async () => { throw new Error('private network detail'); };
    await assert.rejects(authPost('register', {}), error => error instanceof AuthApiError && error.stage === 'csrf' && error.status === 0 && !error.message.includes('private'));
  } finally { globalThis.fetch = original; }
});

test('expired access performs a single refresh for concurrent user requests', async () => {
  const original = globalThis.fetch; let refreshed = false, refreshCalls = 0;
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: { request: async (_name, _options, work) => work() } });
  try {
    globalThis.fetch = async url => {
      if (url === '/api/v1/me') return refreshed ? new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User' } } }), { status: 200 }) : new Response('', { status: 401 });
      if (url === '/api/v1/auth/csrf') return new Response(JSON.stringify({ data: { csrfToken: 'E'.repeat(43) } }), { status: 200 });
      if (url === '/api/v1/auth/refresh') { refreshCalls++; await new Promise(resolve => setTimeout(resolve, 5)); refreshed = true; return new Response(JSON.stringify({ data: {} }), { status: 200 }); }
      throw new Error('unexpected URL');
    };
    const users = await Promise.all([currentUser(), currentUser(), currentUser()]);
    assert.equal(refreshCalls, 1); assert.ok(users.every(user => user?.id === 'u'));
  } finally { globalThis.fetch = original; delete globalThis.navigator.locks; }
});

test('protected email request refreshes and retries only once', async () => {
  const original = globalThis.fetch; let refreshed = false, sends = 0, refreshCalls = 0;
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: { request: async (_name, _options, work) => work() } });
  try {
    globalThis.fetch = async url => {
      if (url === '/api/v1/me') return refreshed ? new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User' } } }), { status: 200 }) : new Response('', { status: 401 });
      if (url === '/api/v1/auth/csrf') return new Response(JSON.stringify({ data: { csrfToken: 'F'.repeat(43) } }), { status: 200 });
      if (url === '/api/v1/auth/refresh') { refreshCalls++; refreshed = true; return new Response(JSON.stringify({ data: {} }), { status: 200 }); }
      if (url === '/api/v1/auth/email/send-code') { sends++; return refreshed ? new Response(JSON.stringify({ data: {} }), { status: 202 }) : new Response('', { status: 401 }); }
      throw new Error('unexpected URL');
    };
    await authPost('email/send-code', {});
    assert.equal(refreshCalls, 1); assert.equal(sends, 2);
  } finally { globalThis.fetch = original; delete globalThis.navigator.locks; }
});

test('independent tabs serialize rotation and re-check the shared access cookie', async () => {
  const original = globalThis.fetch; let refreshed = false, refreshCalls = 0, queue = Promise.resolve();
  const tabA = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}#tab-a`);
  const tabB = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}#tab-b`);
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: { request(_name, _options, work) { const result = queue.then(work); queue = result.then(() => {}, () => {}); return result; } } });
  try {
    globalThis.fetch = async url => {
      if (url === '/api/v1/me') return refreshed ? new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User' } } }), { status: 200 }) : new Response('', { status: 401 });
      if (url === '/api/v1/auth/csrf') return new Response(JSON.stringify({ data: { csrfToken: 'H'.repeat(43) } }), { status: 200 });
      if (url === '/api/v1/auth/refresh') { refreshCalls++; await new Promise(resolve => setTimeout(resolve, 5)); refreshed = true; return new Response(JSON.stringify({ data: {} }), { status: 200 }); }
      throw new Error('unexpected URL');
    };
    const users = await Promise.all([tabA.currentUser(), tabB.currentUser()]);
    assert.equal(refreshCalls, 1); assert.ok(users.every(user => user?.id === 'u'));
  } finally { globalThis.fetch = original; delete globalThis.navigator.locks; }
});

test('browser without Web Locks fails closed instead of racing rotations', async () => {
  const original = globalThis.fetch; const calls = [];
  const originalLocks = Object.getOwnPropertyDescriptor(globalThis.navigator, 'locks');
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: undefined });
  try {
    globalThis.fetch = async url => { calls.push(url); return new Response('', { status: 401 }); };
    assert.equal(await currentUser(), null);
    assert.equal(calls.includes('/api/v1/auth/refresh'), false);
  } finally {
    globalThis.fetch = original;
    if (originalLocks) Object.defineProperty(globalThis.navigator, 'locks', originalLocks);
    else delete globalThis.navigator.locks;
  }
});

test('a live browser schedules renewal when access lifetime elapses', async () => {
  const oldFetch = globalThis.fetch, previousWindow = globalThis.window; let refreshed = false, refreshCalls = 0;
  globalThis.window = {};
  Object.defineProperty(globalThis.navigator, 'locks', { configurable: true, value: { request: async (_name, _options, work) => work() } });
  try {
    globalThis.fetch = async url => {
      if (url === '/api/v1/auth/csrf') return new Response(JSON.stringify({ data: { csrfToken: 'J'.repeat(43) } }), { status: 200 });
      if (url === '/api/v1/auth/login') return new Response(JSON.stringify({ data: { accessExpiresInMs: 0 } }), { status: 200 });
      if (url === '/api/v1/me') return refreshed ? new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User' } } }), { status: 200 }) : new Response('', { status: 401 });
      if (url === '/api/v1/auth/refresh') { refreshCalls++; refreshed = true; return new Response(JSON.stringify({ data: {} }), { status: 200 }); }
      throw new Error('unexpected URL');
    };
    await authPost('login', {});
    await new Promise(resolve => setTimeout(resolve, 1150));
    assert.equal(refreshCalls, 1);
  } finally {
    globalThis.fetch = oldFetch; delete globalThis.navigator.locks;
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
  }
});

test('browser accepts configured access lifetimes above the old ten-minute limit', async () => {
  const oldFetch = globalThis.fetch, previousWindow = globalThis.window, oldSetTimeout = globalThis.setTimeout, oldClearTimeout = globalThis.clearTimeout;
  const delays = [];
  globalThis.window = {};
  globalThis.setTimeout = (_fn, delay) => { delays.push(delay); return 123; };
  globalThis.clearTimeout = () => {};
  try {
    globalThis.fetch = async url => {
      if (url === '/api/v1/auth/csrf') return new Response(JSON.stringify({ data: { csrfToken: 'J'.repeat(43) } }), { status: 200 });
      if (url === '/api/v1/auth/login') return new Response(JSON.stringify({ data: { accessExpiresInMs: 1200000 } }), { status: 200 });
      throw new Error('unexpected URL');
    };
    await authPost('login', {});
    assert.deepEqual(delays, [1201000]);
  } finally {
    globalThis.fetch = oldFetch; globalThis.setTimeout = oldSetTimeout; globalThis.clearTimeout = oldClearTimeout;
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
  }
});

test('photo upload passes multipart through with CSRF without overriding the boundary', async () => {
  const original = globalThis.fetch, calls = [];
  try {
    globalThis.fetch = async (url, options) => {
      calls.push([url, options]);
      return new Response(JSON.stringify(calls.length === 1 ? { data: { csrfToken: 'A'.repeat(43) } } : { data: { saved: true } }), { status: 200 });
    };
    const form = new FormData(); form.append('photo', new Blob(['image']), 'photo.jpg');
    await authPost('profile/photo', form);
    assert.equal(calls[1][0], '/api/v1/auth/profile/photo');
    assert.equal(calls[1][1].body, form);
    assert.equal(calls[1][1].headers['X-CSRF-Token'], 'A'.repeat(43));
    assert.equal(calls[1][1].headers['Content-Type'], undefined);
    assert.equal(calls[1][1].credentials, 'same-origin');
  } finally { globalThis.fetch = original; }
});
