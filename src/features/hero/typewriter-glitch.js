// Promises; the fixed line under the headline (HeroSection.tsx) completes them.
// Every phrase is two lines ("\n" is the break), so the headline always fills its
// two-line box and the fixed line under it never ends up below an empty line.
const PHRASES = {
  fa: [
    'بهترین و جدید ترین\nدوره ها!',
    'مجرب ترین\nاساتید!',
    'با کیفیت و پشتیبانی\nتضمین شده!'
  ],
  en: [
    'The best and\nnewest courses!',
    'The most experienced\ninstructors!',
    'Guaranteed quality\nand support!'
  ]
};

const MIN_SIZE = 16; // px
const CARET_ROOM = 16; // px kept free at the end of the line for the caret

export function initTypewriterGlitch() {
  const root = document.documentElement;
  const typed = document.getElementById('typedText');
  const headline = document.querySelector('.typed-heading');
  let english = root.lang === 'en';
  let phraseIndex = 0;
  let charIndex = 0;
  let deleting = false;
  let typingTimer = 0;
  let resizeTimer = 0;

  // One size for every phrase: the largest at which the longest line of any phrase of
  // the current language fits with its caret. The headline box is two lines of that size
  // (--typed-size, see globals.css), so typing never changes the height of the page; the
  // size itself only changes on load, on resize and with the language.
  function fitHeadline() {
    const previous = typed.textContent;
    const range = document.createRange();
    headline.style.setProperty('--typed-size', 'var(--typed-max)');
    let size = parseFloat(getComputedStyle(headline).fontSize);
    for (const phrase of PHRASES[english ? 'en' : 'fa']) {
      typed.textContent = phrase;
      range.selectNodeContents(typed);
      while (size > MIN_SIZE && range.getBoundingClientRect().width > headline.getBoundingClientRect().width - CARET_ROOM) {
        size -= 1;
        headline.style.setProperty('--typed-size', `${size}px`);
      }
    }
    headline.style.setProperty('--typed-size', `${size}px`);
    typed.textContent = previous;
  }

  function typeNext() {
    const phrases = PHRASES[english ? 'en' : 'fa'];
    const phrase = phrases[phraseIndex % phrases.length];
    typed.textContent = phrase.slice(0, charIndex);
    if (!deleting && charIndex < phrase.length) {
      charIndex++;
      typingTimer = window.setTimeout(typeNext, 78);
    } else if (!deleting) {
      deleting = true;
      typingTimer = window.setTimeout(typeNext, 1750);
    } else if (charIndex > 0) {
      charIndex--;
      typingTimer = window.setTimeout(typeNext, 38);
    } else {
      deleting = false;
      phraseIndex = (phraseIndex + 1) % phrases.length;
      typingTimer = window.setTimeout(typeNext, 320);
    }
  }

  function playGlitch() {
    headline.classList.remove('glitching');
    void headline.offsetWidth;
    headline.classList.add('glitching');
  }

  fitHeadline();
  typeNext();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.setInterval(playGlitch, 2000);
  }
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      window.clearTimeout(typingTimer);
      charIndex = 0;
      deleting = false;
      fitHeadline();
      typeNext();
    }, 120);
  }, { passive: true });
  document.addEventListener('portfolio:languagechange', event => {
    english = event.detail.english;
    phraseIndex = 0;
    charIndex = 0;
    deleting = false;
    window.clearTimeout(typingTimer);
    fitHeadline();
    typeNext();
    typed.setAttribute('aria-label', PHRASES[english ? 'en' : 'fa'][0].replace('\n', ' '));
  });
}
