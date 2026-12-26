export const THEME_CHANGE_EVENT = 'portfolio:themechange';

export interface ThemeChangeDetail {
  background: string;
  accent: string;
  visual: string;
  text: string;
}

export type Cleanup = () => void;

export function dispatchThemeChange(detail: ThemeChangeDetail): void {
  document.dispatchEvent(new CustomEvent<ThemeChangeDetail>(THEME_CHANGE_EVENT, { detail }));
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
