import type { Cleanup } from '@/lib/events';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** Elements are shown while they touch this band of the window (10% is cut off at the top and at the bottom). */
const BAND = '-10% 0px -10% 0px';
/** How far an element travels sideways, in px. */
const DISTANCE = 56;
/** Keep the effect subtle on narrow screens without changing larger layouts. */
const NARROW_DISTANCE = 6;
/** Delay between two elements that arrive together, in ms, and how many steps it may add up to. */
const STAGGER = 45;
const LEAVE_STAGGER = 20;
const MAX_STEPS = 5;
const ENTER: KeyframeAnimationOptions = { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
const LEAVE: KeyframeAnimationOptions = { duration: 280, easing: 'cubic-bezier(0.4, 0, 1, 1)' };

type RevealMove = readonly [element: HTMLElement, from: Keyframe, delay: number];

const started = new WeakSet<HTMLElement>();
const running = new WeakMap<HTMLElement, Animation>();
let observer: IntersectionObserver | null = null;
let reducedMotion: MediaQueryList | null = null;
let observedCount = 0;

/** Sideways offset of the hidden state: `start` is the side the text starts on (right in Persian). */
function offsetOf(element: HTMLElement): number {
  const side = element.dataset.reveal || element.dataset.revealItem;
  if (side !== 'start' && side !== 'end') return 0;
  const rtl = document.documentElement.dir === 'rtl';
  const distance = document.documentElement.clientWidth < 500 ? NARROW_DISTANCE : DISTANCE;
  return (side === 'start') === rtl ? distance : -distance;
}

/** The hidden state of an element as a keyframe. */
function hiddenFrame(element: HTMLElement): Keyframe {
  const offset = offsetOf(element);
  const frame: Keyframe = { opacity: 0, translate: `${offset}px 0` };
  return frame;
}

/**
 * Where a movement starts (read phase): the hidden state when the element
 * comes in from rest, otherwise where it is right now — its own look when it
 * leaves, or the point an interrupted movement had reached.
 */
function startFrame(element: HTMLElement, show: boolean): Keyframe {
  if (show && !running.has(element)) return hiddenFrame(element);
  const style = getComputedStyle(element);
  const frame: Keyframe = { opacity: style.opacity, translate: style.translate };
  return frame;
}

/**
 * Plays one element in or out (write phase) with the Web Animations API, so the
 * element's own CSS transitions and transforms stay untouched (it animates
 * `translate`, not `transform`).
 */
function play(element: HTMLElement, show: boolean, from: Keyframe, delay: number): void {
  running.get(element)?.cancel();
  // Showing: from the start frame to whatever the element's own styles are.
  const frames: Keyframe[] = show ? [{ offset: 0, ...from }] : [from, hiddenFrame(element)];
  const timing = show ? ENTER : LEAVE;
  const animation = element.animate(frames, { duration: timing.duration, easing: timing.easing, delay, fill: 'backwards' });
  running.set(element, animation);
  const forget = (): void => {
    if (running.get(element) === animation) running.delete(element);
  };
  animation.addEventListener('finish', forget, { once: true });
  animation.addEventListener('cancel', forget, { once: true });
}

/** The elements a trigger moves: itself and, for a group, its items. */
function targetsOf(trigger: HTMLElement): HTMLElement[] {
  const targets = trigger.hasAttribute('data-reveal') ? [trigger] : [];
  if (!trigger.hasAttribute('data-reveal-group')) return targets;
  const width = document.documentElement.clientWidth;
  for (const item of trigger.querySelectorAll<HTMLElement>('[data-reveal-item]')) {
    // Items outside the window sideways (slides waiting in a carousel) are not moved: they just follow the group's state.
    const box = item.getBoundingClientRect();
    if (box.right > 0 && box.left < width) targets.push(item);
  }
  return targets;
}

function onIntersect(entries: IntersectionObserverEntry[]): void {
  const hiding: HTMLElement[] = [];
  const showing: HTMLElement[] = [];
  for (const entry of entries) {
    const trigger = entry.target as HTMLElement;
    const show = entry.isIntersecting;
    if (show === (trigger.dataset.revealState === 'in')) continue;
    (show ? showing : hiding).push(trigger);
  }

  for (const [show, triggers] of [[false, hiding], [true, showing]] as const) {
    if (triggers.length === 0) continue;
    triggers.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

    // Read phase: every target and its start frame. Nothing is written until all reads are done (no layout thrashing).
    let step = 0;
    const moves: RevealMove[] = [];
    for (const trigger of triggers) {
      if (reducedMotion?.matches) break;
      const own = Number(trigger.dataset.revealDelay) || 0;
      for (const element of targetsOf(trigger)) {
        const delay = own + Math.min(step, MAX_STEPS) * (show ? STAGGER : LEAVE_STAGGER);
        moves.push([element, startFrame(element, show), delay]);
        step += 1;
      }
    }

    // Write phase.
    for (const [element, from, delay] of moves) play(element, show, from, delay);
    for (const trigger of triggers) {
      if (show) trigger.dataset.revealState = 'in';
      else delete trigger.dataset.revealState;
    }
  }
}

/**
 * Scroll reveal for every `[data-reveal]` element and `[data-reveal-group]`
 * under `root` (see components/ui/reveal/reveal.css for the attributes):
 * hidden at first, they come in from the side when they are scrolled into the
 * reading band — elements arriving together one after another — leave when
 * they are scrolled out of it and come in again on the way back.
 *
 * One shared IntersectionObserver, no scroll listener. Safe to call again
 * after new elements were added. With reduced motion everything simply shows.
 */
export function initScrollReveal(root: ParentNode = document): Cleanup {
  reducedMotion ??= window.matchMedia(REDUCED_MOTION_QUERY);
  if (!('IntersectionObserver' in window) || typeof Element.prototype.animate !== 'function') {
    // Unsupported browsers must never leave content hidden.
    for (const trigger of root.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-group]')) trigger.dataset.revealState = 'in';
    return () => {};
  }
  observer ??= new IntersectionObserver(onIntersect, { rootMargin: BAND });

  const registered: HTMLElement[] = [];
  for (const trigger of root.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-group]')) {
    if (started.has(trigger)) continue;
    started.add(trigger);
    observer.observe(trigger);
    registered.push(trigger);
    observedCount += 1;
  }

  return () => {
    for (const trigger of registered) {
      observer?.unobserve(trigger);
      started.delete(trigger);
      running.get(trigger)?.cancel();
      for (const item of trigger.querySelectorAll<HTMLElement>('[data-reveal-item]')) running.get(item)?.cancel();
      // Remove state when the element can be registered again (e.g. React Strict Mode).
      delete trigger.dataset.revealState;
      observedCount -= 1;
    }
    if (observedCount <= 0) {
      observer?.disconnect();
      observer = null;
      observedCount = 0;
    }
  };
}
