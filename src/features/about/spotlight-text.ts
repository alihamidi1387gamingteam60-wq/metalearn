import type { Cleanup } from '@/lib/events';

export function initSpotlightText(selector = '[data-spotlight]'): Cleanup {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cleanups: Cleanup[] = [];

  document.querySelectorAll<HTMLElement>(selector).forEach(container => {
    if (container.dataset.spotlightReady === 'true') return;
    const base = container.querySelector<HTMLElement>(':scope > .spotlight-base');
    if (!base) return;
    container.dataset.spotlightReady = 'true';

    const mirror = base.cloneNode(true) as HTMLElement;
    mirror.classList.add('spotlight-bright');
    mirror.setAttribute('aria-hidden', 'true');
    mirror.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    container.append(mirror);

    if (reducedMotion) {
      container.classList.add('spotlight-static');
      cleanups.push(() => {
        mirror.remove();
        container.classList.remove('spotlight-static');
        delete container.dataset.spotlightReady;
      });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let frame = 0;
    let active = false;
    const radius = Number(container.dataset.spotlightRadius) || 165;
    container.style.setProperty('--spotlight-radius', `${radius}px`);

    function easeSpotlight(): void {
      currentX += (targetX - currentX) * 0.24;
      currentY += (targetY - currentY) * 0.24;
      container.style.setProperty('--spotlight-x', `${currentX}px`);
      container.style.setProperty('--spotlight-y', `${currentY}px`);
      if (Math.abs(targetX - currentX) > 0.35 || Math.abs(targetY - currentY) > 0.35) {
        frame = requestAnimationFrame(easeSpotlight);
      } else {
        frame = 0;
      }
    }

    function move(event: PointerEvent): void {
      const rect = container.getBoundingClientRect();
      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;
      if (!active) {
        currentX = targetX;
        currentY = targetY;
        active = true;
        container.classList.add('spotlight-active');
      }
      if (!frame) frame = requestAnimationFrame(easeSpotlight);
    }

    function leave(): void {
      active = false;
      container.classList.remove('spotlight-active');
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    container.addEventListener('pointerenter', move, { passive: true, signal });
    container.addEventListener('pointermove', move, { passive: true, signal });
    container.addEventListener('pointerleave', leave, { passive: true, signal });
    container.addEventListener('pointercancel', leave, { passive: true, signal });

    cleanups.push(() => {
      controller.abort();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      mirror.remove();
      container.classList.remove('spotlight-active');
      delete container.dataset.spotlightReady;
    });
  });

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
