'use client';

import { useLocale } from '@/hooks/use-locale';

export function CourseSearchDialog() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <>
      <div className="search-backdrop" id="courseSearchBackdrop" hidden />
      <section className="course-search-dialog" id="courseSearchDialog" role="dialog" aria-modal="true" aria-labelledby="courseSearchTitle" hidden>
        <div className="course-search-top">
          <h2 id="courseSearchTitle">{fa ? 'جستجوی دوره‌ها' : 'Search courses'}</h2>
          <button className="search-dialog-close" id="closeCourseSearch" type="button" aria-label={fa ? 'بستن جستجو' : 'Close search'}>×</button>
        </div>
        <label className="visually-hidden" htmlFor="courseSearchInput">{fa ? 'نام دوره را جستجو کنید' : 'Search course names'}</label>
        <div className="course-search-field">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
          <input id="courseSearchInput" type="search" autoComplete="off" spellCheck={false} aria-controls="courseSearchResults" placeholder={fa ? 'نام دوره را بنویسید…' : 'Type a course name…'} />
        </div>
        <div id="courseSearchResults" className="course-search-results" role="list" aria-live="polite" />
      </section>
    </>
  );
}
