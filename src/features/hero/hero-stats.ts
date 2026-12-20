import { onLanguageChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

export function initHeroStats(): Cleanup {
  const container = document.getElementById('heroStats');
  const counters = [...(container?.querySelectorAll<HTMLElement>('[data-counter]') ?? [])];
  if (!container || counters.length === 0) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = 1800;
  let started = false;
  let progress = 0;
  let frame = 0;
  let english = document.documentElement.lang === 'en';
  let numberFormat = new Intl.NumberFormat(english ? 'en-US' : 'fa-IR');

  function paint(counter: HTMLElement, value: number, complete = false): void {
    const output = counter.querySelector<HTMLElement>('.hero-stat-number');
    if (!output) return;
    const prefix = counter.dataset.prefix ?? '';
    output.textContent = `${prefix}${numberFormat.format(Math.max(0, Math.floor(value)))}`;
    if (complete) output.dataset.complete = 'true';
  }

  function paintAll(ratio: number, complete = false): void {
    for (const counter of counters) {
      const target = Number(counter.dataset.target) || 0;
      paint(counter, target * ratio, complete);
    }
  }

  function animate(startTime: number): void {
    const tick = (now: number): void => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      progress = 1 - Math.pow(1 - elapsed, 4);
      paintAll(progress, elapsed >= 1);
      frame = elapsed < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  function start(): void {
    if (started) return;
    started = true;
    if (reducedMotion) {
      progress = 1;
      paintAll(1, true);
      return;
    }
    paintAll(0);
    animate(performance.now());
  }

  onLanguageChange(detail => {
    english = detail.english;
    numberFormat = new Intl.NumberFormat(english ? 'en-US' : 'fa-IR');
    container.setAttribute('aria-label', english ? 'Training statistics' : 'آمار آموزشی');
    paintAll(progress, progress >= 1);
  }, signal);

  let observer: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting) return;
      start();
      observer?.disconnect();
      observer = null;
    }, { threshold: 0.2 });
    observer.observe(container);
  } else {
    start();
  }

  return () => {
    controller.abort();
    observer?.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
