'use client';

import { useLocale } from '@/hooks/use-locale';
import type { ToastMessage } from './toast';

/** One shared, accessible visual treatment for application notifications. */
export function Toast({ message, kind, onDismiss }: ToastMessage & { onDismiss: () => void }) {
  const { language } = useLocale();
  return <div className={`toast toast--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
    <span className="toast__symbol" aria-hidden="true">{kind === 'success' ? '✓' : kind === 'error' ? '!' : 'i'}</span>
    <span className="toast__message">{typeof message === 'string' ? message : message[language]}</span>
    <button type="button" onClick={onDismiss} aria-label={language === 'fa' ? 'بستن پیام' : 'Dismiss notification'}>×</button>
  </div>;
}
