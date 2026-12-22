'use client';
import { useRef, type MouseEvent, type PointerEvent } from 'react';

/** Dismiss only a complete pointer click on the backdrop, never a drag out of a dialog. */
export function useBackdropDismiss<T extends HTMLElement>(dismiss: () => void, disabled = false) {
  const startedOutside = useRef(false);
  function isOutside(event: MouseEvent<T> | PointerEvent<T>) {
    if (event.target !== event.currentTarget) return false;
    if (event.currentTarget.tagName !== 'DIALOG') return true;
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  }
  return {
    onPointerDown(event: PointerEvent<T>) { startedOutside.current = event.button === 0 && isOutside(event); },
    onClick(event: MouseEvent<T>) {
      if (startedOutside.current && !disabled && isOutside(event)) dismiss();
      startedOutside.current = false;
    }
  };
}
