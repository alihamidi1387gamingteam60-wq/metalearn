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
