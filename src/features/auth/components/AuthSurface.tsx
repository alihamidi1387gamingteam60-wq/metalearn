'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';

import { useCallback, useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useLocale } from '@/hooks/use-locale';

export interface AuthBackButtonProps {
  onClick?: () => void;
}

/** Top-corner back button shared by both intercepted route modals and direct auth pages. */
export function AuthBackButton({ onClick }: AuthBackButtonProps) {
  const router = useRouter();
  const { language } = useLocale();

  const handleBack = useCallback(() => {
    if (onClick) {
      onClick();
      return;
    }
    if (window.history.length > 1) {
      router.back();
    } else {
      guardedPush(router,'/');
    }
  }, [onClick, router]);

  return (
    <button
      className="auth-back"
      type="button"
      onClick={handleBack}
      aria-label={AUTH_TEXT.back[language]}
    >
      <span className="auth-back__icon" aria-hidden="true">
        <Icon name="arrow-start" />
      </span>
      <span>{AUTH_TEXT.back[language]}</span>
    </button>
  );
}

export interface AuthSurfaceProps {
  children: ReactNode;
}

/**
 * Fullscreen two-column auth layout:
 * - start side (RIGHT in Persian/RTL, LEFT in English/LTR): form fields anchored to edge
 * - opposite side (LEFT in Persian/RTL, RIGHT in English/LTR): ambient halo flush against edge
 */
export function AuthSurface({ children }: AuthSurfaceProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const surface = surfaceRef.current;
    const halo = haloRef.current;
    if (!surface || !halo || event.pointerType === 'touch') return;
    const rect = surface.getBoundingClientRect();
    const isLtr = document.documentElement.dir === 'ltr';
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    const x = isLtr ? 84 + relX * 16 : relX * 16;
    const y = 38 + relY * 24;
    halo.style.setProperty('--halo-x', `${x}%`);
    halo.style.setProperty('--halo-y', `${y}%`);
  }

  function handlePointerLeave() {
    const halo = haloRef.current;
    if (!halo) return;
    halo.style.removeProperty('--halo-x');
    halo.style.removeProperty('--halo-y');
  }

  return (
    <div
      className="auth-surface"
      ref={surfaceRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="auth-surface__form-col">
        <div className="auth-surface__form-inner">{children}</div>
      </div>
      <div className="auth-surface__halo-col" ref={haloRef} aria-hidden="true">
        <div className="auth-halo">
          <div className="auth-halo__core" />
          <div className="auth-halo__orbit" />
          <div className="auth-halo__orbit auth-halo__orbit--two" />
        </div>
      </div>
    </div>
  );
}

/** Standalone fullscreen page wrapper used when auth routes are opened directly or refreshed. */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <AuthBackButton />
      <div className="auth-page__card">
        <AuthSurface>{children}</AuthSurface>
      </div>
    </main>
  );
}
