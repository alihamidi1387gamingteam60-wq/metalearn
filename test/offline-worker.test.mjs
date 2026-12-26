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

function lifecycleWorker({failedAsset=false}={}) {
 const listeners={},calls=[],stores=new Map();
 const names=['metalearn-offline-game-1111111111111111','metalearn-offline-game-2222222222222222'];
 stores.set(names[0],new Map([['/offline-game/chunk-OLD00001.js',new Response('OLD1')]]));
 stores.set(names[1],new Map([['/offline-game/index.html',new Response('OLD HTML')],['/offline-game/chunk-OLD00002.js',new Response('OLD2')]]));
 const caches={async open(name){if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return {async match(key){return store.get(typeof key==='string'?key:new URL(key.url).pathname)?.clone()},async put(key,value){store.set(key,value)}}},async keys(){return [...stores.keys()]},async delete(name){calls.push(`delete:${name}`);return stores.delete(name)}};
 const manifest={version:'abcdef1234567890',files:['/offline-game/index.html','/offline-game/chunk-NEW00001.js']};
 const context={URL,Response,caches,console,fetch:async path=>{const url=typeof path==='string'?path:new URL(path.url).pathname;if(url==='/offline-game/manifest.json')return Response.json(manifest);if(failedAsset&&url.endsWith('.js'))throw Error('network failure');return new Response(url.endsWith('.html')?'NEW HTML':'NEW JS',{headers:{'content-type':url.endsWith('.html')?'text/html':'text/javascript'}})},self:{location:{href:'https://example.test/offline-worker.js?v=abcdef1234567890',origin:'https://example.test'},registration:{},skipWaiting:async()=>calls.push('skipWaiting'),clients:{claim:async()=>calls.push('claim')},addEventListener:(event,fn)=>{listeners[event]=fn}}};
 vm.runInNewContext(readFileSync('public/offline-worker.js','utf8'),context);
 const dispatch=type=>{let promise;listeners[type]({waitUntil:p=>{promise=p}});return promise};
 const fetchAsset=url=>{let promise;listeners.fetch({request:request(url),respondWith:p=>{promise=p}});return promise};
 return {stores,calls,dispatch,fetchAsset};
}
test('successful bundle installs before takeover; activation keeps the previous version for old game chunks only',async()=>{
 const w=lifecycleWorker();await w.dispatch('install');assert.deepEqual(w.calls,['skipWaiting']);assert.ok(w.stores.has('metalearn-offline-game-abcdef1234567890'));
 await w.dispatch('activate');assert.ok(w.calls.includes('claim'));assert.equal(w.stores.has('metalearn-offline-game-1111111111111111'),false);assert.equal(w.stores.has('metalearn-offline-game-2222222222222222'),true);
 assert.equal(await (await w.fetchAsset('/offline-game/index.html')).text(),'NEW HTML');assert.equal(await (await w.fetchAsset('/offline-game/chunk-OLD00002.js')).text(),'OLD2');
 assert.equal(await (await w.fetchAsset('/offline-game/unexpected.html')).text(),'NEW HTML');
});
test('a failed bundle download never activates or removes the previous version',async()=>{
 const w=lifecycleWorker({failedAsset:true});await assert.rejects(w.dispatch('install'),/network failure/);assert.ok(!w.calls.includes('skipWaiting'));assert.ok(!w.stores.has('metalearn-offline-game-abcdef1234567890'));assert.ok(w.stores.has('metalearn-offline-game-2222222222222222'));
});
