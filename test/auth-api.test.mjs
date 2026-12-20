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
    globalThis.fetch = async () => new Response('', { status: 401 });
    assert.equal(await currentUser(), null);
    globalThis.fetch = async () => new Response(JSON.stringify({ data: { user: { id: 3 } } }), { status: 200 });
    await assert.rejects(currentUser(), AuthApiError);
  } finally { globalThis.fetch = original; }
});

test('session hydration accepts only the current server response', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User', email: 'person@example.test', phone: null, emailVerified: true, phoneVerified: false } } }), { status: 200 });
    assert.deepEqual(await currentUser(), { id: 'u', displayName: 'User', email: 'person@example.test', phone: null, emailVerified: true, phoneVerified: false });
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
