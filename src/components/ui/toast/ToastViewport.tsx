'use client';

import { useEffect, useRef, useState } from 'react';
import { consumeArticleDraftSavedNotice, isToastText, showToast, type ToastMessage } from './toast';
import { Toast } from './ToastItem';
import './toast.css';

type Toast = ToastMessage & { id: number };

export function ToastViewport() {
  const [messages, setMessages] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const sequence = useRef(0);
  useEffect(() => {
    const active = timers.current;
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<ToastMessage>).detail;
      if (!detail || !isToastText(detail.message) || !['success', 'error', 'info'].includes(detail.kind)) return;
      const id = ++sequence.current;
      setMessages(previous => [...previous.slice(-3), { id, message: detail.message, kind: detail.kind }]);
      active.set(id, setTimeout(() => { active.delete(id); setMessages(previous => previous.filter(item => item.id !== id)); }, 8000));
    };
    window.addEventListener('metalearn:toast', receive);
    if (consumeArticleDraftSavedNotice()) showToast({fa:'پیش‌نویس ذخیره شد.',en:'Draft saved.'}, 'success');
    return () => { window.removeEventListener('metalearn:toast', receive); active.forEach(clearTimeout); active.clear(); };
  }, []);
  function dismiss(id: number) {
    const timer = timers.current.get(id); if (timer) clearTimeout(timer);
    timers.current.delete(id); setMessages(previous => previous.filter(item => item.id !== id));
  }
  return <div className="toast-viewport" aria-live="polite" aria-relevant="additions">
    {messages.map(item => <Toast key={item.id} message={item.message} kind={item.kind} onDismiss={() => dismiss(item.id)} />)}
  </div>;
}
