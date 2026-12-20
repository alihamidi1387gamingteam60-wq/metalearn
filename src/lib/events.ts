import type { Direction, Language } from '@/hooks/use-locale';

export const LANGUAGE_CHANGE_EVENT = 'portfolio:languagechange';
export const THEME_CHANGE_EVENT = 'portfolio:themechange';

export interface LanguageChangeDetail {
  english: boolean;
  lang: Language;
  dir: Direction;
}

export interface ThemeChangeDetail {
  background: string;
  accent: string;
  visual: string;
  text: string;
}

export type Cleanup = () => void;

export function dispatchLanguageChange(detail: LanguageChangeDetail): void {
  document.dispatchEvent(new CustomEvent<LanguageChangeDetail>(LANGUAGE_CHANGE_EVENT, { detail }));
}

export function dispatchThemeChange(detail: ThemeChangeDetail): void {
  document.dispatchEvent(new CustomEvent<ThemeChangeDetail>(THEME_CHANGE_EVENT, { detail }));
}

export function onLanguageChange(
  handler: (detail: LanguageChangeDetail) => void,
  signal?: AbortSignal
): Cleanup {
  const listener = (event: Event) => {
    handler((event as CustomEvent<LanguageChangeDetail>).detail);
  };
  document.addEventListener(LANGUAGE_CHANGE_EVENT, listener, signal ? { signal } : undefined);
  return () => document.removeEventListener(LANGUAGE_CHANGE_EVENT, listener);
}

export function onThemeChange(
  handler: (detail: ThemeChangeDetail) => void,
  signal?: AbortSignal
): Cleanup {
  const listener = (event: Event) => {
    handler((event as CustomEvent<ThemeChangeDetail>).detail);
  };
  document.addEventListener(THEME_CHANGE_EVENT, listener, signal ? { signal } : undefined);
  return () => document.removeEventListener(THEME_CHANGE_EVENT, listener);
}
