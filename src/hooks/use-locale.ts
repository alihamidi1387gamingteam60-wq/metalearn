/** Existing localized content uses these types; the interface is Persian-only. */
export type Language = 'fa' | 'en';
export type Direction = 'rtl' | 'ltr';
export type Localized<T = string> = Record<Language, T>;

export function useLocale(): { language: Language; direction: Direction } {
  return { language: 'fa', direction: 'rtl' };
}
