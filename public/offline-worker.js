/* Only the public, versioned offline game shell is cached. User documents and APIs are never cached. */
const PREFIX = 'metalearn-offline-game-';
const VERSION = new URL(self.location.href).searchParams.get('v');
const CACHE = PREFIX + VERSION;
const SHELL = '/offline-game/index.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (!/^[a-f0-9]{16}$/.test(VERSION || '')) throw new Error('Invalid offline bundle version');
    const response = await fetch('/offline-game/manifest.json', { cache: 'no-store', credentials: 'omit' });
    if (!response.ok || response.redirected) throw new Error('Offline manifest unavailable');
    const manifest = await response.json();
    if (manifest.version !== VERSION || !Array.isArray(manifest.files) || !manifest.files.includes(SHELL) || !manifest.files.every(path => /^\/offline-game\/[a-zA-Z0-9._-]+$/.test(path))) throw new Error('Invalid offline manifest');
    const cache = await caches.open(CACHE);
    try {
      for (const path of manifest.files) {
        const asset = await fetch(path, { cache: 'reload', credentials: 'omit', redirect: 'error' });
        const type = asset.headers.get('content-type') || '';
        if (!asset.ok || (path.endsWith('.html') && !type.includes('text/html')) || (path.endsWith('.js') && !/javascript|ecmascript/.test(type)) || (path.endsWith('.css') && !type.includes('text/css'))) throw new Error('Offline asset unavailable');
        await cache.put(path, asset);
      }
    } catch (error) { await caches.delete(CACHE); throw error; }
    // Activate only after the entire new bundle is cached successfully.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep one prior bundle so a currently open offline game can still lazy-load
    // its immutable chunks after this worker takes over. Only public assets live here.
    const previous = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(previous.slice(0, -1).map(key => caches.delete(key)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/offline-game/') && url.pathname !== '/offline-game/manifest.json') {
    event.respondWith((async () => {
      const current = await (await caches.open(CACHE)).match(url.pathname);
      if (current) return current;
      // Never serve an old HTML shell or arbitrary cached content as a fallback.
      if (/^\/offline-game\/(?:chunk|offline-entry)-[A-Z0-9]+\.(?:js|css)$/.test(url.pathname)) {
        const previous = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
        for (const key of previous.reverse()) {
          const asset = await (await caches.open(key)).match(url.pathname);
          if (asset) return asset;
        }
      }
      return fetch(req);
    })());
    return;
  }
  if (req.mode === 'navigate' && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/_next/') && url.pathname !== '/offline-health') {
    event.respondWith((async () => {
      try { return (await event.preloadResponse) || await fetch(req); }
      catch { return (await (await caches.open(CACHE)).match(SHELL)) || Response.error(); }
    })());
    return;
  }
  // Failed Next client-side navigation requests do not trigger document navigation.
  // Notify only the originating tab; leave the actual request as a network error.
  if ((req.headers.get('rsc') === '1' || url.searchParams.has('_rsc')) && !req.headers.has('next-router-prefetch') && !/prefetch/i.test(req.headers.get('purpose') || '')) {
    event.respondWith((async () => {
      try { return await fetch(req); }
      catch {
        url.searchParams.delete('_rsc');
        const client = event.clientId && await self.clients.get(event.clientId);
        client?.postMessage({ type: 'metalearn:navigation-failed', url: url.pathname + url.search });
        return Response.error();
      }
    })());
  }
});
