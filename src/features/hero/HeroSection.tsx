'use client';

import { useLocale } from '@/hooks/use-locale';
import { HeroCube } from './HeroCube';
import './hero-copy.css';

export function HeroSection() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <section id="home" className="hero hero-header">
      <div className="hero-copy">
        <div className="hero-eyebrow" data-reveal="start">
          <span className="hero-eyebrow__border" aria-hidden="true" />
          <span className="hero-eyebrow__tag" dir={fa ? 'rtl' : 'ltr'}>
            <span className="hero-eyebrow__code" dir="ltr" aria-hidden="true">{fa ? '>' : '<'}</span>
            <span dir={fa ? 'rtl' : 'ltr'}>{fa ? 'متالرن، آموزش برنامه‌نویسی و بلاکچین' : 'MetaLearn, programming and blockchain education'}</span>
            <span className="hero-eyebrow__code" dir="ltr" aria-hidden="true">{fa ? '</' : '/>'}</span>
          </span>
        </div>
        <h1 className="typed-heading" data-reveal="start">
          <span className="visually-hidden">{fa ? 'بهترین و جدید ترین دوره ها!' : 'The best and newest courses!'}</span>
          <span id="typedText" aria-hidden="true" />
        </h1>
        <p className="hero-tagline" data-reveal="start">{fa ? 'همه رو در آکادمی متا لرن تجربه کنید!' : 'Experience it all at MetaLearn Academy!'}</p>
        <button className="hero-search-trigger" id="openCourseSearch" data-reveal="start" type="button" aria-haspopup="dialog" aria-controls="courseSearchDialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
          <span>{fa ? 'جستجو در دوره‌ها' : 'Search courses'}</span>
        </button>
        <div className="hero-stats-wrap">
        <div className="hero-stats" id="heroStats" aria-label={fa ? 'آمار آموزشی' : 'Training statistics'}>
          <div className="hero-stat" data-reveal="start" data-counter data-target="17" data-prefix="">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5.5c3.2-.8 6.1-.3 8.5 1.5v12c-2.4-1.8-5.3-2.3-8.5-1.5zM20.5 5.5c-3.2-.8-6.1-.3-8.5 1.5v12c2.4-1.8 5.3-2.3 8.5-1.5z" /><path d="M6.5 9h2.8M6.5 12h2.8M14.7 9h2.8M14.7 12h2.8" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label">{fa ? 'دوره فعال' : 'Active courses'}</span></div>
          </div>
          <div className="hero-stat" data-reveal="start" data-counter data-target="155000" data-prefix="">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><path d="M2.8 19.5v-1.2a6.2 6.2 0 0 1 12.4 0v1.2zM16 5.2a3.1 3.1 0 0 1 0 5.8M17 13.5a5.2 5.2 0 0 1 4.2 5.1v.9h-4" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label">{fa ? 'دانشجو' : 'Students'}</span></div>
          </div>
          <div className="hero-stat" data-reveal="start" data-counter data-target="1000" data-prefix="+">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.8" /><path d="M12 6.5v5.8l3.8 2.1M7.5 2.7 5.8 4.4M16.5 2.7l1.7 1.7" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label">{fa ? 'ساعت آموزش' : 'Hours of learning'}</span></div>
          </div>
        </div>
        </div>
      </div>
      <HeroCube fa={fa} />
    </section>
  );
}
