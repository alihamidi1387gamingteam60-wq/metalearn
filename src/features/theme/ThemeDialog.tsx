'use client';

import { useLocale } from '@/hooks/use-locale';
import { DEFAULT_THEME_ID, THEMES } from './themes';
import './theme-dialog.css';

/**
 * Colour theme picker: one tile per theme in themes.ts. Opened by #openTheme
 * (the settings gear); theme-language.ts applies the chosen theme.
 */
export function ThemeDialog() {
  const { language } = useLocale();
  return (
    <>
      <div className="dialog-backdrop" id="dialogBackdrop" hidden />
      <section className="theme-dialog" id="themeDialog" role="dialog" aria-modal="true" aria-label={language === 'fa' ? 'انتخاب تم رنگی' : 'Choose colour theme'} hidden>
        <button className="dialog-close" id="closeTheme" type="button" aria-label={language === 'fa' ? 'بستن پنجره' : 'Close dialog'}>×</button>
        <p className="theme-dialog__title">{language === 'fa' ? 'تم رنگی' : 'Colour theme'}</p>
        <div className="presets" role="group" aria-label={language === 'fa' ? 'تم‌های رنگی' : 'Colour themes'}>
          {THEMES.map(theme => (
            <button
              className={`preset${theme.id === DEFAULT_THEME_ID ? ' active' : ''}`}
              type="button"
              data-preset={theme.id}
              aria-pressed={theme.id === DEFAULT_THEME_ID}
              key={theme.id}
            >
              <span className="preset__badge" style={{ background: theme.primary, color: theme.badgeText }} aria-hidden="true">{theme.badge}</span>
              <span className="preset__name">{theme.name}</span>
              <span className="swatches" aria-hidden="true">
                <i style={{ background: theme.primary }} />
                <i style={{ background: theme.secondary }} />
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
