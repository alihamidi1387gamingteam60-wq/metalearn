'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';

import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { AuthBackButton, AuthSurface } from './AuthSurface';

export interface AuthModalProps {
  children: ReactNode;
  ariaLabel: Localized;
}

/**
 * Fullscreen route-based modal overlay rendered in the `@modal` parallel slot.
 * Returning via the top-corner back button or Escape restores the previous
 * route via `router.back()` when opened inside the SPA, or navigates to `/`.
 */
export function AuthModal({ children, ariaLabel }: AuthModalProps) {
  const router = useRouter();
  const { language } = useLocale();
  const { consumeModalOpenedInApp } = useAuthUI();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<Element | null>(null);

  const closeModal = useCallback(() => {
    if (consumeModalOpenedInApp() || window.history.length > 1) {
      router.back();
    } else {
      guardedPush(router,'/');
    }
  }, [consumeModalOpenedInApp, router]);

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = [
      ...dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="auth-backdrop" onKeyDown={handleKeyDown}>
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel[language]}
        ref={dialogRef}
        tabIndex={-1}
      >
        <AuthBackButton onClick={closeModal} />
        <AuthSurface>{children}</AuthSurface>
      </div>
    </div>
  );
}
