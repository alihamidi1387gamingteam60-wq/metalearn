/** A no-cache same-origin probe; browser online status alone is not reliable. */
export async function siteReachable(signal?: AbortSignal): Promise<boolean> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4500);
  const abort = () => controller.abort();
  if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
  try {
    const response = await fetch('/offline-health', { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal });
    return response.status === 204 && response.headers.get('X-Offline-Probe') === 'metalearn';
  } catch { return false; }
  finally { window.clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
}

/** Retries promptly, backs off, stops in background and checks again on online/focus. */
export function watchRecovery(onReachable: () => void): () => void {
  let stopped = false, attempt = 0, timer = 0, inFlight = false;
  const controller = new AbortController();
  const delays = [2000, 3000, 5000];
  async function check() {
    window.clearTimeout(timer);
    if (stopped || inFlight || document.hidden) return;
    inFlight = true;
    const reachable = await siteReachable(controller.signal);
    inFlight = false;
    if (stopped) return;
    if (reachable) { stopped = true; onReachable(); return; }
    timer = window.setTimeout(check, delays[Math.min(attempt++, delays.length - 1)]);
  }
  const trigger = () => { attempt = 0; void check(); };
  window.addEventListener('online', trigger);
  document.addEventListener('visibilitychange', trigger);
  void check();
  return () => { stopped = true; controller.abort(); window.clearTimeout(timer); window.removeEventListener('online', trigger); document.removeEventListener('visibilitychange', trigger); };
}
