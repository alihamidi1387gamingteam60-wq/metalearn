import { onLanguageChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

/** Same condition as the media query in section-dots.css, negated. */
const FITS_QUERY = '(min-width: 1024px) and (min-height: 480px)';
/**
 * A later section has to be ahead by this much to take over. When two sections are
 * both (almost) whole on screen — a tall window — the earlier one keeps the dot
 * until a tenth of it has left, instead of losing it on the first pixel of scroll.
 */
const LEAD = 0.1;
/** A section counts as whole on screen from this share on. */
const WHOLE = 0.99;
/** How long a clicked link may take to bring its section on screen before the click is forgotten, in ms. */
const TRAVEL_TIME = 3000;
/** How long the name of a newly reached section stays open, in ms. */
const ANNOUNCE_TIME = 1500;

const started = new WeakSet<HTMLElement>();

/**
 * Drives one dots navigation: marks the dot of the section on screen
 * (`aria-current`), shows the navigation once the page has left its gate
 * section (`data-visible`) and names a section when it is reached. Scrolling
 * itself is left to the links (`href="#id"`).
 */
function runSectionDots(nav: HTMLElement): Cleanup {
  const links = new Map<string, HTMLAnchorElement>();
  for (const link of nav.querySelectorAll<HTMLAnchorElement>('a[data-section]')) {
    const sectionId = link.dataset.section;
    if (sectionId) links.set(sectionId, link);
  }
  const sections = [...links.keys()]
    .map(id => document.getElementById(id))
    .filter((element): element is HTMLElement => element !== null);
  const gateId = nav.dataset.showAfter || null;
  const fits = window.matchMedia(FITS_QUERY);
  const controller = new AbortController();
  const { signal } = controller;

  let current: string | null = null;
  let wanted: string | null = null;
  let wantedReached = false;
  let wantedTimer = 0;
  let announceTimer = 0;
  let frame = 0;
  let listening = false;

  function announce(link: HTMLAnchorElement | undefined): void {
    window.clearTimeout(announceTimer);
    for (const other of links.values()) delete other.dataset.announce;
    if (!link || nav.dataset.visible !== 'true') return;
    link.dataset.announce = 'true';
    announceTimer = window.setTimeout(() => delete link.dataset.announce, ANNOUNCE_TIME);
  }

  function setVisible(visible: boolean): boolean {
    if ((nav.dataset.visible === 'true') === visible) return false;
    nav.dataset.visible = String(visible);
    return true;
  }

  function setCurrent(id: string): void {
    const changed = id !== current;
    if (changed) {
      current = id;
      for (const [section, link] of links) {
        if (section === id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
    const shown = setVisible(!gateId || id !== gateId);
    if (changed || shown) announce(links.get(id));
  }

  function forgetWanted(): void {
    window.clearTimeout(wantedTimer);
    wantedTimer = 0;
    wanted = null;
    wantedReached = false;
  }

  function measure(): void {
    frame = 0;
    const bottom = window.innerHeight;
    let best: HTMLElement | null = null;
    let bestShare = 0;
    let wantedShare = 0;
    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      const visible = Math.min(rect.bottom, bottom) - Math.max(rect.top, 0);
      if (visible <= 0 || rect.height <= 0) continue;
      const share = visible / Math.min(rect.height, bottom);
      if (section.id === wanted) wantedShare = share;
      if (!best || share > bestShare + LEAD) {
        best = section;
        bestShare = share;
      }
    }

    if (wanted) {
      if (wantedShare >= WHOLE) {
        wantedReached = true;
        setCurrent(wanted);
        return;
      }
      // It was on screen and the page has been scrolled away from it: back to the plain rule.
      if (wantedReached) forgetWanted();
    }

    const scrolled = window.scrollY;
    const last = sections[sections.length - 1];
    if (last && scrolled > 0 && scrolled + bottom >= document.documentElement.scrollHeight - 2) setCurrent(last.id);
    else if (best) setCurrent(best.id);
  }

  function schedule(): void {
    if (!frame) frame = window.requestAnimationFrame(measure);
  }

  /** A click on any link to one of the sections (`href="#id"`), wherever the link is on the page. */
  function onLinkClick(event: MouseEvent): void {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const href = link?.getAttribute('href');
    const id = href ? href.slice(1) : '';
    if (!id || !links.has(id)) return;
    forgetWanted();
    wanted = id;
    // If the section never gets whole on screen (it is taller than the window can show), the click is dropped.
    wantedTimer = window.setTimeout(() => {
      if (!wantedReached) forgetWanted();
    }, TRAVEL_TIME);
    schedule();
  }

  function stopListening(): void {
    if (!listening) return;
    listening = false;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    document.removeEventListener('click', onLinkClick);
    forgetWanted();
  }

  function update(): void {
    if (fits.matches && !listening) {
      listening = true;
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule, { passive: true });
      document.addEventListener('click', onLinkClick);
    } else if (!fits.matches && listening) {
      stopListening();
    }
    if (fits.matches) schedule();
    else if (gateId) setVisible(false);
  }

  fits.addEventListener('change', update, { signal });
  // Section heights change with the language (text length) and once fonts and images are in.
  onLanguageChange(schedule, signal);
  window.addEventListener('load', schedule, { once: true, signal });
  update();

  return () => {
    controller.abort();
    stopListening();
    window.clearTimeout(announceTimer);
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    started.delete(nav);
  };
}

/**
 * Starts every `<SectionDots>` under `root` that is not running yet.
 */
export function initSectionDots(root: ParentNode = document): Cleanup {
  const cleanups: Cleanup[] = [];
  for (const nav of root.querySelectorAll<HTMLElement>('[data-section-dots]')) {
    if (started.has(nav)) continue;
    started.add(nav);
    cleanups.push(runSectionDots(nav));
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
