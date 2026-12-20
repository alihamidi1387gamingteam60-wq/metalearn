'use client';

import { useEffect } from 'react';
import { initTypewriterGlitch } from '@/features/hero/typewriter-glitch';
import { initSectionDots } from '@/components/ui/section-dots/section-dots';
import { initScrollReveal } from '@/components/ui/reveal/scroll-reveal';
import { initCodeWindow } from '@/features/hero/code-window';
import { initHeroStats } from '@/features/hero/hero-stats';
import { initGlobeMesh } from '@/features/about/globe-mesh';
import { initSpotlightText } from '@/features/about/spotlight-text';
import { initCourseSearch } from '@/features/search/course-search';
import type { Cleanup } from '@/lib/events';

/**
 * Home-page DOM/canvas effects mounted alongside the hero and showcase sections
 * and cleanly torn down when navigating away in the SPA.
 */
export function PortfolioEffects() {
  useEffect(() => {
    const cleanups: Cleanup[] = [
      initSectionDots(),
      initScrollReveal(),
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
