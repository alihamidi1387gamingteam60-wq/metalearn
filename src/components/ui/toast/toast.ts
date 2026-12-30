import type { Localized } from '@/hooks/use-locale';

export type ToastKind = 'success' | 'error' | 'info';
export type ToastText = string | Localized;
export interface ToastMessage { message: ToastText; kind: ToastKind; }

export function isToastText(value: unknown): value is ToastText {
  if (typeof value === 'string') return Boolean(value.trim());
  if (!value || typeof value !== 'object') return false;
  const text = value as Partial<Localized>;
  return typeof text.fa === 'string' && Boolean(text.fa.trim()) && typeof text.en === 'string' && Boolean(text.en.trim());
}

/** Do not include identifiers, credentials or raw provider responses in notifications. */
export function showToast(message: ToastText, kind: ToastKind = 'info'): void {
  if (typeof window !== 'undefined' && isToastText(message)) window.dispatchEvent(new CustomEvent<ToastMessage>('metalearn:toast', { detail: { message, kind } }));
}

const DRAFT_SAVED_NOTICE = 'metalearn:article-draft-saved';
const DRAFT_NOTICE_TTL = 60_000;
/** Store only a fixed notice and same-origin destination, never article content. */
export function queueArticleDraftSavedNotice(destination: string): void {
  if (typeof window === 'undefined') return;
  try {
    const target = new URL(destination, window.location.href);
    if (target.origin !== window.location.origin || !['http:', 'https:'].includes(target.protocol)) return;
    window.sessionStorage.setItem(DRAFT_SAVED_NOTICE, JSON.stringify({ path: target.pathname, time: Date.now() }));
  } catch { /* Storage can be unavailable; the immediate toast remains visible. */ }
}
/** Consume once on the destination page, discarding stale or malformed entries. */
export function consumeArticleDraftSavedNotice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_SAVED_NOTICE);
    window.sessionStorage.removeItem(DRAFT_SAVED_NOTICE);
    if (!raw || raw.length > 4096) return false;
    const entry: unknown = JSON.parse(raw);
    if (!entry || typeof entry !== 'object') return false;
    const value = entry as {path?:unknown;time?:unknown};
    return typeof value.path === 'string' && value.path === window.location.pathname &&
      typeof value.time === 'number' && Number.isFinite(value.time) && value.time <= Date.now() && Date.now() - value.time <= DRAFT_NOTICE_TTL;
  } catch { return false; }
}
