export type ToastKind = 'success' | 'error' | 'info';
export interface ToastMessage { message: string; kind: ToastKind; }

/** Do not include identifiers, credentials or raw provider responses in notifications. */
export function showToast(message: string, kind: ToastKind = 'info'): void {
  if (typeof window !== 'undefined' && message.trim()) window.dispatchEvent(new CustomEvent<ToastMessage>('metalearn:toast', { detail: { message, kind } }));
}
