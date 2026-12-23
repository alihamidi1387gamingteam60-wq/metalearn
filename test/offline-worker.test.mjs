import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function worker({ network, cached = true } = {}) {
  const listeners = {}, messages = [], requests = [];
  const cache = new Map(cached ? [['/offline-game/index.html', new Response('OFFLINE', { headers: { 'content-type': 'text/html' } })]] : []);
  const caches = { open: async () => ({ match: async key => cache.get(typeof key === 'string' ? key : new URL(key.url).pathname)?.clone(), put: async (key, value) => { cache.set(key, value); } }), keys: async () => [], delete: async () => true };
  const context = { URL, Response, caches, console, fetch: async req => { requests.push(req); return network ? network(req) : new Response('NETWORK'); }, self: { location: { href: 'https://example.test/offline-worker.js?v=abcdef1234567890', origin: 'https://example.test' }, registration: {}, clients: { claim: async () => {}, get: async () => ({ postMessage: value => messages.push(value) }) }, addEventListener: (event, fn) => { listeners[event] = fn; } } };
  vm.runInNewContext(readFileSync('public/offline-worker.js', 'utf8'), context);
  function handle(request) { let response; listeners.fetch({ request, clientId: 'tab', preloadResponse: Promise.resolve(undefined), respondWith: promise => { response = promise; } }); return response; }
  return { handle, requests, messages, cache };
}
const request = (url, mode = 'cors', headers = {}, method = 'GET') => ({ url: 'https://example.test' + url, mode, method, headers: new Headers(headers) });

test('document navigation uses network, serves cached shell on network failure, and preserves HTTP errors', async () => {
  const good = worker({ network: async () => new Response('SERVER ERROR', { status: 503 }) });
  const response = await good.handle(request('/dashboard', 'navigate'));
  assert.equal(response.status, 503); assert.equal(await response.text(), 'SERVER ERROR');
  const failed = worker({ network: async () => { throw new TypeError('offline'); } });
  assert.equal(await (await failed.handle(request('/dashboard?private=1', 'navigate'))).text(), 'OFFLINE');
  const empty = worker({ cached: false, network: async () => { throw new TypeError('offline'); } });
  assert.equal((await empty.handle(request('/dashboard', 'navigate'))).type, 'error');
});

test('only offline shell assets are cache-first; API and non-GET requests are never intercepted', async () => {
  const w = worker();
  assert.equal(await (await w.handle(request('/offline-game/index.html'))).text(), 'OFFLINE');
  assert.equal(w.requests.length, 0);
  assert.equal(w.handle(request('/api/v1/me', 'navigate')), undefined);
  assert.equal(w.handle(request('/api/v1/me')), undefined);
  assert.equal(w.handle(request('/dashboard', 'navigate', {}, 'POST')), undefined);
  assert.equal(w.handle(request('/offline-health')), undefined);
});

test('failed real client navigation is reported without internal cache key; prefetch is ignored', async () => {
  const w = worker({ network: async () => { throw new TypeError('offline'); } });
  assert.equal((await w.handle(request('/dashboard/wallet?tab=1&_rsc=xyz', 'cors', { rsc: '1' }))).type, 'error');
  assert.equal(w.messages.length, 1); assert.equal(w.messages[0].url, '/dashboard/wallet?tab=1');
  assert.equal(w.handle(request('/dashboard?_rsc=prefetch', 'cors', { rsc: '1', 'next-router-prefetch': '1' })), undefined);
});
