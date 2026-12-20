'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { AuthSurface } from './AuthSurface';
import './auth.css';

export interface AuthModalProps {
  children: ReactNode;
  ariaLabel: string;
}

/**
 * Route-based modal overlay rendered in the `@modal` parallel slot. Closing
 * restores the previous route via `router.back()` when opened inside the SPA,
 * or navigates to `/` if no prior in-app entry exists.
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
      router.push('/');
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

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) closeModal();
  }

  return (
    <div className="auth-backdrop" onMouseDown={handleBackdropClick} onKeyDown={handleKeyDown}>
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          className="auth-modal__close"
          type="button"
          onClick={closeModal}
          aria-label={AUTH_TEXT.closeModal[language]}
        >
          <Icon name="x" />
        </button>
        <AuthSurface>{children}</AuthSurface>
      </div>
    </div>
  );
}
