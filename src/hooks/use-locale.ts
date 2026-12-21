'use client';

import { useSyncExternalStore } from 'react';
import { LANGUAGE_CHANGE_EVENT } from '@/lib/events';

export type Language = 'fa' | 'en';
export type Direction = 'rtl' | 'ltr';
export type Localized<T = string> = Record<Language, T>;

/** The root language is the shared source of truth for React and page effects. */
function subscribe(onChange: () => void) {
  document.addEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  return () => document.removeEventListener(LANGUAGE_CHANGE_EVENT, onChange);
}

const getLanguage = (): Language => (document.documentElement.lang === 'en' ? 'en' : 'fa');
const getServerLanguage = (): Language => 'fa';

/** Current UI language and reading direction, updated live when the user switches language. */
export function useLocale(): { language: Language; direction: Direction } {
  const language = useSyncExternalStore(subscribe, getLanguage, getServerLanguage);
  return { language, direction: language === 'fa' ? 'rtl' : 'ltr' };
}
