/**
 * Colour themes, named after programming languages and taken from their logos.
 * This file is the single source: the root layout paints the default theme on
 * <html>, the theme dialog lists these entries and theme-language.ts applies them.
 *
 * A theme is two colours and a dark page background in the same family:
 *   primary    main colour — links, buttons, prices, the typed headline
 *   secondary  second colour — the falling characters, the globe, glows, code keywords
 */
export interface Theme {
  id: string;
  /** Shown in the theme dialog. */
  name: string;
  /** Two letters in the theme's tile. */
  badge: string;
  /** Colour of those letters on the primary colour. */
  badgeText: string;
  primary: string;
  secondary: string;
  background: string;
}

export const THEMES: readonly Theme[] = [
  // Logo: yellow square, near-black letters. The black gives the page background; the second colour is a deeper gold of the same yellow.
  { id: 'js', name: 'JavaScript', badge: 'JS', badgeText: '#323330', primary: '#F7DF1E', secondary: '#C9A800', background: '#12120E' },
  // Logo: blue square, white letters.
  { id: 'ts', name: 'TypeScript', badge: 'TS', badgeText: '#FFFFFF', primary: '#3178C6', secondary: '#FFFFFF', background: '#060C16' },
  // Java's warm red and cool blue, paired with a dark neutral background.
  { id: 'java', name: 'Java', badge: 'JA', badgeText: '#FFFFFF', primary: '#E76F00', secondary: '#5382A1', background: '#111318' },
  // Logo: "Gopher blue" wordmark; the lighter blue is the gopher itself.
  { id: 'go', name: 'Go', badge: 'GO', badgeText: '#FFFFFF', primary: '#00ADD8', secondary: '#5DC9E2', background: '#04121A' }
];

export const DEFAULT_THEME_ID = 'js';

export function getTheme(id: string): Theme | undefined {
  return THEMES.find(theme => theme.id === id);
}

/** Guaranteed default theme object for server rendering without non-null assertions. */
export const DEFAULT_THEME: Theme = THEMES.find(theme => theme.id === DEFAULT_THEME_ID) ?? THEMES[0];

/** Mixes two `#RRGGBB` colours; `amount` is the share of the second one (0–1). */
function mix(first: string, second: string, amount: number): string {
  const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return `#${[0, 1, 2]
    .map(index => Math.round(channel(first, index) * (1 - amount) + channel(second, index) * amount).toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();
}

/**
 * The CSS variables of a theme. Values stay plain `#RRGGBB` (except `--line`),
 * because the canvas effects read them straight from the root element.
 */
export function themeVariables(theme: Theme): Record<string, string> {
  const soft = mix(theme.primary, '#FFFFFF', 0.45); // a pale tint of the primary: thin lines and highlights
  return {
    '--page-bg': theme.background,
    '--accent': theme.primary,
    '--visual-accent': theme.secondary,
    '--accent-secondary': theme.secondary,
    '--crystal': soft,
    '--energy-accent': soft,
    '--line': `color-mix(in srgb,${soft} 16%,transparent)`
  };
}
