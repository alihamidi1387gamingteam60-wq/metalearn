import { dispatchLanguageChange, dispatchThemeChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';
import { DEFAULT_THEME_ID, getTheme, themeVariables } from './themes';

export function initThemeLanguage(): Cleanup {
  const root = document.documentElement;
  const dialogEl = document.getElementById('themeDialog');
  const backdropEl = document.getElementById('dialogBackdrop');
  const openButtonEl = document.getElementById('openTheme');
  const closeButtonEl = document.getElementById('closeTheme');
  const languageButtonEl = document.getElementById('languageToggle');
  const languageLabelEl = document.getElementById('languageLabel');
  if (
    !dialogEl
    || !backdropEl
    || !(openButtonEl instanceof HTMLButtonElement)
    || !(closeButtonEl instanceof HTMLButtonElement)
    || !(languageButtonEl instanceof HTMLButtonElement)
    || !languageLabelEl
  ) {
    return () => {};
  }

  const dialog = dialogEl;
  const backdrop = backdropEl;
  const openButton = openButtonEl;
  const closeButton = closeButtonEl;
  const languageButton = languageButtonEl;
  const languageLabel = languageLabelEl;
  const presets = [...document.querySelectorAll<HTMLButtonElement>('.preset')];
  const controller = new AbortController();
  const { signal } = controller;

  let english = root.lang === 'en';
  let previousFocus: Element | null = null;

  function announceThemeChange(): void {
    const css = getComputedStyle(root);
    dispatchThemeChange({
      background: css.getPropertyValue('--page-bg').trim(),
      accent: css.getPropertyValue('--accent').trim(),
      visual: css.getPropertyValue('--visual-accent').trim(),
      text: css.getPropertyValue('--text').trim()
    });
  }

  function applyTheme(id: string | undefined): void {
    if (!id) return;
    const theme = getTheme(id);
    if (!theme) return;
    for (const [name, value] of Object.entries(themeVariables(theme))) {
      root.style.setProperty(name, value);
    }
    root.dataset.theme = theme.id;
    presets.forEach(button => {
      const active = button.dataset.preset === theme.id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    announceThemeChange();
  }

  function setLanguage(nextEnglish: boolean, announce = true): void {
    english = Boolean(nextEnglish);
    const lang = english ? 'en' : 'fa';
    const dir = english ? 'ltr' : 'rtl';
    if (root.lang !== lang) root.lang = lang;
    if (root.dir !== dir) root.dir = dir;
    document.querySelectorAll<HTMLElement>('[data-fa][data-en]').forEach(element => {
      const value = english ? element.dataset.en : element.dataset.fa;
      if (value !== undefined && element.textContent !== value) element.textContent = value;
    });
    const nextLabel = english ? 'فا' : 'EN';
    if (languageLabel.textContent !== nextLabel) languageLabel.textContent = nextLabel;
    languageButton.setAttribute('aria-label', english ? 'Switch language to Persian' : 'تغییر زبان به انگلیسی');
    if (announce) dispatchLanguageChange({ english, lang, dir });
  }

  function openDialog(): void {
    previousFocus = document.activeElement;
    dialog.hidden = false;
    backdrop.hidden = false;
    closeButton.focus();
  }

  function closeDialog(): void {
    if (dialog.hidden) return;
    dialog.hidden = true;
    backdrop.hidden = true;
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
    else openButton.focus();
  }

  openButton.addEventListener('click', openDialog, { signal });
  closeButton.addEventListener('click', closeDialog, { signal });
  backdrop.addEventListener('click', closeDialog, { signal });
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (dialog.hidden) return;
    if (event.key === 'Escape') {
      closeDialog();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }, { signal });
  presets.forEach(button => {
    button.addEventListener('click', () => applyTheme(button.dataset.preset), { signal });
  });
  languageButton.addEventListener('click', () => setLanguage(!english), { signal });

  setLanguage(english, false);
  const initialTheme = root.dataset.theme || DEFAULT_THEME_ID;
  presets.forEach(button => {
    const active = button.dataset.preset === initialTheme;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (initialTheme !== DEFAULT_THEME_ID) {
    applyTheme(initialTheme);
  }

  return () => {
    controller.abort();
  };
}
