'use client';

import { useEffect } from 'react';
import { initAsciiRain } from '@/lib/effects/ascii-rain';
import { initCursorRing } from '@/lib/effects/cursor-ring';
import { initTypewriterGlitch } from '@/features/hero/typewriter-glitch';
import { initThemeLanguage } from '@/features/theme/theme-language';
import { initMobileMenu } from '@/components/layout/mobile-menu';
import { initNavScribble } from '@/components/layout/scribble-loop';
import { initSectionDots } from '@/components/ui/section-dots/section-dots';
import { initFloatingDocks } from '@/components/ui/floating-dock/floating-dock';
import { initScrollReveal } from '@/components/ui/reveal/scroll-reveal';
import { initCodeWindow } from '@/features/hero/code-window';
import { initHeroStats } from '@/features/hero/hero-stats';
import { initGlobeMesh } from '@/features/about/globe-mesh';
import { initSpotlightText } from '@/features/about/spotlight-text';
import { initCourseSearch } from '@/features/search/course-search';
import type { Cleanup } from '@/lib/events';

/**
 * Isolates imperative DOM/canvas effects from the server-rendered React tree
 * and tears every listener, observer, timer, and animation frame down cleanly
 * on unmount (safe under React Strict Mode double-mount).
 */
export function PortfolioEffects() {
  useEffect(() => {
    const cleanups: Cleanup[] = [
      initThemeLanguage(),
      initMobileMenu(),
      initNavScribble(),
      initSectionDots(),
      initFloatingDocks(),
      initScrollReveal(),
      initCursorRing(),
      initAsciiRain(),
      initTypewriterGlitch(),
      initCodeWindow(),
      initGlobeMesh(),
      initSpotlightText(),
      initCourseSearch(),
      initHeroStats()
    ];

    return () => {
      for (let i = cleanups.length - 1; i >= 0; i--) {
        cleanups[i]();
      }
    };
  }, []);

  return null;
}
