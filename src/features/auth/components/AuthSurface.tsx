'use client';

import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import './auth.css';

export interface AuthSurfaceProps {
  children: ReactNode;
  titleId?: string;
}

/**
 * Two-column auth layout matching the reference pattern:
 * - start side (RIGHT in Persian/RTL, LEFT in English/LTR): form fields
 * - opposite side (LEFT in Persian/RTL, RIGHT in English/LTR): atmospheric theme halo
 */
export function AuthSurface({ children }: AuthSurfaceProps) {
  const haloRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const halo = haloRef.current;
    if (!halo || event.pointerType === 'touch') return;
    const rect = halo.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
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
    <div className="auth-surface">
      <div className="auth-surface__form-col">{children}</div>
      <div
        className="auth-surface__halo-col"
        ref={haloRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        aria-hidden="true"
      >
        <div className="auth-halo">
          <div className="auth-halo__core" />
          <div className="auth-halo__orbit" />
          <div className="auth-halo__orbit auth-halo__orbit--two" />
        </div>
      </div>
    </div>
  );
}

/** Standalone page wrapper used when auth routes are opened directly or refreshed. */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-page__card">
        <AuthSurface>{children}</AuthSurface>
      </div>
    </main>
  );
}
