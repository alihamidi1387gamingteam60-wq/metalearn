import type { Cleanup } from '@/lib/events';

const started = new WeakSet<HTMLElement>();

/**
 * Tap, keyboard and click-outside behaviour of one `<FloatingDock>`. Opening on
 * hover needs no script (floating-dock.css); this adds what a touch screen and a
 * keyboard need: the button pins the drawer open or closes it, Escape and a
 * click elsewhere close it, and so does using a control marked `data-dock-close`.
 */
function runFloatingDock(dock: HTMLElement): Cleanup {
  const trigger = dock.querySelector<HTMLButtonElement>('.floating-dock__trigger');
  if (!trigger) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const isOpen = (): boolean => dock.dataset.open === 'true';

  function setOpen(open: boolean): void {
    dock.dataset.open = String(open);
    trigger?.setAttribute('aria-expanded', String(open));
  }

  trigger.addEventListener('click', () => setOpen(!isOpen()), { signal });
  dock.addEventListener('click', (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest('[data-dock-close]')) setOpen(false);
  }, { signal });
  document.addEventListener('click', (event: MouseEvent) => {
    if (isOpen() && event.target instanceof Node && !dock.contains(event.target)) setOpen(false);
  }, { signal });
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    setOpen(false);
    if (dock.contains(document.activeElement)) trigger.focus();
  }, { signal });

  return () => {
    controller.abort();
    started.delete(dock);
  };
}

/**
 * Starts every `<FloatingDock>` under `root` that is not running yet.
 */
export function initFloatingDocks(root: ParentNode = document): Cleanup {
  const cleanups: Cleanup[] = [];
  for (const dock of root.querySelectorAll<HTMLElement>('[data-floating-dock]')) {
    if (started.has(dock)) continue;
    started.add(dock);
    cleanups.push(runFloatingDock(dock));
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
