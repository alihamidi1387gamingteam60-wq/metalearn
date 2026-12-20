import type { Language, Localized } from '@/hooks/use-locale';
import { onLanguageChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

const MOBILE_QUERY = '(max-width: 680px)'; // same breakpoint as the header styles in globals.css

const LABELS: Record<'open' | 'close', Localized> = {
  open: { fa: 'باز کردن منو', en: 'Open menu' },
  close: { fa: 'بستن منو', en: 'Close menu' }
};

/**
 * Hamburger menu of the site header on phones: the button opens and closes the
 * link list, and the list also closes on Escape, on a tap outside, after
 * picking a link and when the window grows past the phone breakpoint.
 */
export function initMobileMenu(): Cleanup {
  const button = document.querySelector<HTMLButtonElement>('.mobile-toggle');
  const menu = document.getElementById('primary-links');
  if (!button || !menu) return () => {};

  const controller = new AbortController();
  const { signal } = controller;

  const isOpen = (): boolean => button.getAttribute('aria-expanded') === 'true';

  function updateLabel(): void {
    const language: Language = document.documentElement.lang === 'en' ? 'en' : 'fa';
    button?.setAttribute('aria-label', LABELS[isOpen() ? 'close' : 'open'][language]);
  }

  function setOpen(open: boolean): void {
    button?.setAttribute('aria-expanded', String(open));
    menu?.classList.toggle('is-open', open);
    updateLabel();
  }

  button.addEventListener('click', () => setOpen(!isOpen()), { signal });
  menu.addEventListener('click', (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
  }, { signal });
  document.addEventListener('click', (event: MouseEvent) => {
    if (isOpen() && event.target instanceof Node && !button.contains(event.target) && !menu.contains(event.target)) {
      setOpen(false);
    }
  }, { signal });
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !isOpen()) return;
    setOpen(false);
    button.focus();
  }, { signal });
  window.matchMedia(MOBILE_QUERY).addEventListener('change', (event: MediaQueryListEvent) => {
    if (!event.matches) setOpen(false);
  }, { signal });
  onLanguageChange(updateLabel, signal);
  updateLabel();

  return () => {
    controller.abort();
    setOpen(false);
  };
}
