import { selectCourse } from '@/features/courses/course-events';
import { COURSES } from '@/features/courses/courses.data';
import { onLanguageChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

interface CourseSearchEntry {
  id: string;
  title: { fa: string; en: string };
  titleText: string;
  text: string;
}

/** Lower-cases and unifies Persian/Arabic letter variants and half-spaces so queries match however they are typed. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064A\u0649]/g, '\u06CC') // Arabic yeh, alef maksura -> Persian yeh
    .replace(/\u0643/g, '\u06A9') // Arabic kaf -> Persian kaf
    .replace(/[\u200C\u200F\u200E]/g, ' ') // half-space and direction marks -> space
    .replace(/\s+/g, ' ')
    .trim();
}

/** Searchable text of every course, in both languages, built once from the catalogue. */
const COURSE_INDEX: readonly CourseSearchEntry[] = COURSES.map(course => ({
  id: course.id,
  title: course.title,
  titleText: normalizeSearchText(`${course.title.fa} ${course.title.en}`),
  text: normalizeSearchText([
    course.title.fa,
    course.title.en,
    course.summary.fa,
    course.summary.en,
    ...course.keywords
  ].join(' '))
}));

export function initCourseSearch(): Cleanup {
  const triggerEl = document.getElementById('openCourseSearch');
  const dialogEl = document.getElementById('courseSearchDialog');
  const backdropEl = document.getElementById('courseSearchBackdrop');
  const closeButtonEl = document.getElementById('closeCourseSearch');
  const inputEl = document.getElementById('courseSearchInput');
  const resultsEl = document.getElementById('courseSearchResults');
  if (
    !(triggerEl instanceof HTMLButtonElement)
    || !dialogEl
    || !backdropEl
    || !(closeButtonEl instanceof HTMLButtonElement)
    || !(inputEl instanceof HTMLInputElement)
    || !resultsEl
  ) {
    return () => {};
  }

  const trigger = triggerEl;
  const dialog = dialogEl;
  const backdrop = backdropEl;
  const closeButton = closeButtonEl;
  const input = inputEl;
  const results = resultsEl;
  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;

  let previousFocus: Element | null = null;
  let english = root.lang === 'en';
  let focusFrame = 0;

  function setStatus(message: string): void {
    results.replaceChildren();
    const status = document.createElement('p');
    status.className = 'course-search-empty';
    status.id = 'courseSearchStatus';
    status.textContent = message;
    results.append(status);
    dialog.setAttribute('aria-describedby', status.id);
  }

  function search(query = ''): void {
    const normalized = normalizeSearchText(query);

    if (COURSE_INDEX.length === 0) {
      setStatus(english ? 'No course titles have been added for search yet.' : 'عنوان دوره‌ای برای جستجو ثبت نشده است.');
      return;
    }
    if (!normalized) {
      setStatus(english ? 'Type a course name or keyword to search.' : 'نام یا کلیدواژهٔ دوره را برای جستجو بنویسید.');
      return;
    }

    // Courses whose title matches come first; titleText is precomputed once.
    const matches = COURSE_INDEX
      .filter(course => course.text.includes(normalized))
      .sort((a, b) => Number(b.titleText.includes(normalized)) - Number(a.titleText.includes(normalized)));
    if (matches.length === 0) {
      setStatus(english ? 'No matching courses found.' : 'دوره‌ای با این عبارت پیدا نشد.');
      return;
    }

    results.replaceChildren();
    dialog.removeAttribute('aria-describedby');
    for (const course of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'course-search-result';
      button.setAttribute('role', 'listitem');
      button.textContent = course.title[english ? 'en' : 'fa'];
      button.addEventListener('click', () => {
        close();
        selectCourse(course.id); // the courses section slides to the card and highlights it
      });
      results.append(button);
    }
  }

  function updateLanguage(): void {
    english = root.lang === 'en';
    input.placeholder = english ? 'Type a course name…' : 'نام دوره را بنویسید…';
    input.setAttribute('aria-label', english ? 'Search course titles' : 'جستجوی نام دوره‌ها');
    closeButton.setAttribute('aria-label', english ? 'Close search' : 'بستن جستجو');
    search(input.value);
  }

  function open(): void {
    previousFocus = document.activeElement;
    dialog.hidden = false;
    backdrop.hidden = false;
    input.value = '';
    updateLanguage();
    if (focusFrame) window.cancelAnimationFrame(focusFrame);
    focusFrame = window.requestAnimationFrame(() => {
      focusFrame = 0;
      input.focus();
    });
  }

  function close(): void {
    if (focusFrame) window.cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    dialog.hidden = true;
    backdrop.hidden = true;
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }

  trigger.addEventListener('click', open, { signal });
  closeButton.addEventListener('click', close, { signal });
  backdrop.addEventListener('click', close, { signal });
  input.addEventListener('input', () => search(input.value), { signal });
  onLanguageChange(updateLanguage, signal);
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (dialog.hidden) return;
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')];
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
  updateLanguage();

  return () => {
    controller.abort();
    if (focusFrame) window.cancelAnimationFrame(focusFrame);
    focusFrame = 0;
  };
}
