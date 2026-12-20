import { DEFAULT_THEME_ID, getTheme, themeVariables } from './themes';

const EVENT_THEME = 'portfolio:themechange';
const EVENT_LANGUAGE = 'portfolio:languagechange';

export function initThemeLanguage() {
  const root = document.documentElement;
  const dialog = document.getElementById('themeDialog');
  const backdrop = document.getElementById('dialogBackdrop');
  const openButton = document.getElementById('openTheme');
  const closeButton = document.getElementById('closeTheme');
  const languageButton = document.getElementById('languageToggle');
  const languageLabel = document.getElementById('languageLabel');
  let english = root.lang === 'en';

  function announceThemeChange() {
    const css = getComputedStyle(root);
    document.dispatchEvent(new CustomEvent(EVENT_THEME, {
      detail: {
        background: css.getPropertyValue('--page-bg').trim(),
        accent: css.getPropertyValue('--accent').trim(),
        visual: css.getPropertyValue('--visual-accent').trim(),
        text: css.getPropertyValue('--text').trim()
      }
    }));
  }

  function applyTheme(id) {
    const theme = getTheme(id);
    if (!theme) return;
    for (const [name, value] of Object.entries(themeVariables(theme))) root.style.setProperty(name, value);
    root.dataset.theme = theme.id;
    document.querySelectorAll('.preset').forEach(button => {
      const active = button.dataset.preset === theme.id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    announceThemeChange();
  }

  function setLanguage(nextEnglish) {
    english = Boolean(nextEnglish);
    root.lang = english ? 'en' : 'fa';
    root.dir = english ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-fa][data-en]').forEach(element => {
      element.textContent = english ? element.dataset.en : element.dataset.fa;
    });
    languageLabel.textContent = english ? 'فا' : 'EN';
    languageButton.setAttribute('aria-label', english ? 'Switch language to Persian' : 'تغییر زبان به انگلیسی');
    document.dispatchEvent(new CustomEvent(EVENT_LANGUAGE, {
      detail: { english, lang: root.lang, dir: root.dir }
    }));
  }

  function openDialog() {
    dialog.hidden = false;
    backdrop.hidden = false;
    closeButton.focus();
  }
  function closeDialog() {
    dialog.hidden = true;
    backdrop.hidden = true;
    openButton.focus();
  }

  openButton.addEventListener('click', openDialog);
  closeButton.addEventListener('click', closeDialog);
  backdrop.addEventListener('click', closeDialog);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dialog.hidden) closeDialog();
  });
  document.querySelectorAll('.preset').forEach(button => {
    button.addEventListener('click', () => applyTheme(button.dataset.preset));
  });
  languageButton.addEventListener('click', () => setLanguage(!english));

  setLanguage(english);
  applyTheme(DEFAULT_THEME_ID);
}
