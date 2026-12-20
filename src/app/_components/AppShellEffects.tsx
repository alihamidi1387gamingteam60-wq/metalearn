'use client';

import { useEffect } from 'react';
import { initAsciiRain } from '@/lib/effects/ascii-rain';
import { initCursorRing } from '@/lib/effects/cursor-ring';
import { initThemeLanguage } from '@/features/theme/theme-language';
import { initMobileMenu } from '@/components/layout/mobile-menu';
import { initNavScribble } from '@/components/layout/scribble-loop';
import { initFloatingDocks } from '@/components/ui/floating-dock/floating-dock';
import type { Cleanup } from '@/lib/events';

/**
 * Global imperative DOM/canvas effects attached to the persistent root layout.
 * Mounted once across SPA route transitions so canvases, theme, language, and
 * header interactions never flicker or remount.
 */
export function AppShellEffects() {
  useEffect(() => {
    const cleanups: Cleanup[] = [
      initThemeLanguage(),
      initMobileMenu(),
      initNavScribble(),
      initFloatingDocks(),
      initCursorRing(),
      initAsciiRain()
    ];

    return () => {
      for (let i = cleanups.length - 1; i >= 0; i--) {
        cleanups[i]();
      }
    };
  }, []);

  return null;
}
