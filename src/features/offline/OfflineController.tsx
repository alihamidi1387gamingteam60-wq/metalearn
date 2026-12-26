'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from '@/hooks/use-locale';
import { siteReachable, watchRecovery } from './connectivity';
import './offline-controller.css';

const PREFIX = 'metalearn-offline-game-';
async function shellReady(): Promise<boolean> {
  if (!navigator.serviceWorker?.controller || !('caches' in window)) return false;
  try {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && await (await caches.open(key)).match('/offline-game/index.html')) return true;
  } catch { /* Browser storage can be disabled or evicted. */ }
  return false;
}

/** Keeps existing page state intact until a failed destination needs navigation on recovery. */
export function OfflineController() {
  const { language } = useLocale();
  const [offline, setOffline] = useState(false), [available, setAvailable] = useState(false);
  const iframe = useRef<HTMLIFrameElement>(null), pending = useRef<string | null>(null);
  const lastLink = useRef<{ href: string; time: number } | null>(null);
  const active = useRef(false);
  useEffect(() => { try { sessionStorage.setItem('metalearn-offline-language', language); } catch { /* Optional. */ } }, [language]);
  useEffect(() => {
    // Local development must update the offline bundle too; otherwise an old
    // worker on localhost keeps serving stale games indefinitely. Do not install
    // a worker on arbitrary development/preview hosts.
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if ((process.env.NODE_ENV !== 'production' && !local) || !('serviceWorker' in navigator) || !window.isSecureContext) return;
    let disposed = false, timer = 0, stopRecovery: (() => void) | undefined;
    let probeBusy = false, disconnected = false;
    const controller = new AbortController();
    function recover() {
      if (disposed || !active.current) return;
      active.current = false; stopRecovery?.(); stopRecovery = undefined;
      const destination = pending.current; pending.current = null;
      if (destination) { window.location.assign(destination); return; }
      setOffline(false);
    }
    async function showOffline(destination?: string) {
      if (destination) {
        try {
          const url = new URL(destination, location.origin);
          if (url.origin === location.origin && /^https?:$/.test(url.protocol)) pending.current = url.pathname + url.search + url.hash;
        } catch { /* Ignore invalid destinations. */ }
      }
      if (active.current || disposed) return;
      active.current = true;
      const ready = await shellReady();
      if (disposed || !active.current) return;
      setAvailable(ready); setOffline(true);
      stopRecovery = watchRecovery(recover);
    }
    async function verify() {
      if (probeBusy || disposed || document.hidden || active.current) return;
      probeBusy = true;
      let ok = await siteReachable(controller.signal);
      // Online indicators and a single slow request are unreliable; verify once more.
      if (!ok && navigator.onLine && !disposed) ok = await siteReachable(controller.signal);
      probeBusy = false;
      if (!disposed) disconnected = !ok;
    }
    const periodic = () => { void verify(); timer = window.setTimeout(periodic, 30000); };
    const offlineEvent = () => { void verify(); };
    const visible = () => { if (!document.hidden && !active.current) void verify(); };
    const clicks = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const a = event.target.closest('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.hasAttribute('download') || (a.target && a.target !== '_self') || a.origin !== location.origin || !/^https?:$/.test(a.protocol)) return;
      const href = a.pathname + a.search + a.hash;
      lastLink.current = { href, time: Date.now() };
      if ((disconnected || !navigator.onLine) && (a.pathname !== location.pathname || a.search !== location.search)) {
        event.preventDefault();
        event.stopPropagation();
        void (async () => {
          const reachable = await siteReachable(controller.signal);
          if (disposed) return;
          disconnected = !reachable;
          if (reachable) window.location.assign(href);
          else await showOffline(href);
        })();
      }
    };
    const message = (event: MessageEvent) => {
      if (event.source === navigator.serviceWorker.controller && event.data?.type === 'metalearn:navigation-failed' && typeof event.data.url === 'string') {
        let url: URL;
        try { url = new URL(event.data.url, location.origin); } catch { return; }
        if (url.origin !== location.origin) return;
        const link = lastLink.current;
        const target = link && Date.now() - link.time < 15000 && new URL(link.href, location.origin).pathname === url.pathname ? link.href : url.pathname + url.search;
        void showOffline(target);
      }
      if (event.origin === location.origin && event.source === iframe.current?.contentWindow && event.data?.type === 'metalearn:offline-recovered') recover();
    };
    async function register() {
      try {
        const response = await fetch('/offline-game/manifest.json', { cache: 'no-store', credentials: 'omit', signal: controller.signal });
        if (!response.ok) return;
        const manifest = await response.json();
        if (!/^[a-f0-9]{16}$/.test(manifest.version)) return;
        await navigator.serviceWorker.register(`/offline-worker.js?v=${manifest.version}`, { scope: '/', updateViaCache: 'none' });
      } catch { /* Offline support must never block the site. */ }
    }
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => { void register(); }, { timeout: 5000 }) : window.setTimeout(() => { void register(); }, 2000);
    window.addEventListener('offline', offlineEvent);
    document.addEventListener('visibilitychange', visible);
    document.addEventListener('click', clicks, true);
    navigator.serviceWorker.addEventListener('message', message);
    window.addEventListener('message', message);
    timer = window.setTimeout(periodic, 30000);
    if (!navigator.onLine) void verify();
    return () => {
      disposed = true; active.current = false; controller.abort(); stopRecovery?.(); window.clearTimeout(timer);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
      window.removeEventListener('offline', offlineEvent); document.removeEventListener('visibilitychange', visible);
      document.removeEventListener('click', clicks, true); navigator.serviceWorker.removeEventListener('message', message); window.removeEventListener('message', message);
    };
  }, []);
  useEffect(() => {
    if (!offline) return;
    const previous = [...document.body.children].filter(element => !element.classList.contains('offline-layer')).map(element => ({ element, inert: (element as HTMLElement).inert }));
    previous.forEach(({ element }) => { (element as HTMLElement).inert = true; });
    return () => previous.forEach(({ element, inert }) => { (element as HTMLElement).inert = inert; });
  }, [offline]);
  if (!offline || typeof document === 'undefined') return null;
  return createPortal(<div className="offline-layer">
    {available ? <iframe ref={iframe} title={language === 'fa' ? 'بازی‌های حالت قطع ارتباط' : 'Offline games'} src="/offline-game/index.html" /> :
      <div className="offline-layer__fallback" role="alert">{language === 'fa' ? 'ارتباط با سایت برقرار نیست. پس از اتصال دوباره ادامه می‌دهیم؛ بازی هنوز برای حالت آفلاین آماده نشده است.' : 'The site is unreachable. We will continue when the connection returns; offline games are not ready yet.'}</div>}
  </div>, document.body);
}
