import { CODE_SAMPLES } from './code-samples';
import './hero-copy.css';

/**
 * An invisible, fully typed copy of one snippet, laid out exactly like the typed
 * one (same rows, same wrapping). It only reserves the room the snippet will need.
 */
function CodeSizer({ sample }: { sample: string }) {
  const lines = sample.split('\n');
  return (
    <span className="code-sizer" aria-hidden="true">
      {lines.map((line, index) => (
        <span className="code-line" key={index}>
          <span className="code-line-number">{String(index + 1).padStart(2, '0')}</span>
          <span className="code-line-text">{line}{index === lines.length - 1 ? <span className="code-caret" /> : null}</span>
        </span>
      ))}
    </span>
  );
}

export function HeroSection() {
  return (
    <section id="home" className="hero hero-header">
      <div className="hero-copy">
        <h1 className="typed-heading" data-reveal="start">
          <span className="visually-hidden">بهترین و جدید ترین دوره ها!</span>
          <span id="typedText" aria-hidden="true" />
        </h1>
        <p className="hero-tagline" data-reveal="start" data-fa="همه در آکادمی متا لرن" data-en="All at MetaLearn Academy">همه در آکادمی متا لرن</p>
        <button className="hero-search-trigger" id="openCourseSearch" data-reveal="start" type="button" aria-haspopup="dialog" aria-controls="courseSearchDialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
          <span data-fa="جستجو در دوره‌ها" data-en="Search courses">جستجو در دوره‌ها</span>
        </button>
        <div className="hero-stats-wrap">
          <div className="hero-stats-heading" aria-hidden="true"><span data-fa="متا لرن در یک نگاه" data-en="MetaLearn at a glance">متا لرن در یک نگاه</span><span className="hero-stats-heading-line" /><span className="hero-stats-heading-mark">ML / 01</span></div>
        <div className="hero-stats" id="heroStats" aria-label="آمار آموزشی">
          <div className="hero-stat" data-reveal="start" data-counter data-target="17" data-prefix="">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5.5c3.2-.8 6.1-.3 8.5 1.5v12c-2.4-1.8-5.3-2.3-8.5-1.5zM20.5 5.5c-3.2-.8-6.1-.3-8.5 1.5v12c2.4-1.8 5.3-2.3 8.5-1.5z" /><path d="M6.5 9h2.8M6.5 12h2.8M14.7 9h2.8M14.7 12h2.8" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label" data-fa="دوره فعال" data-en="Active courses">دوره فعال</span></div>
          </div>
          <div className="hero-stat" data-reveal="start" data-counter data-target="155000" data-prefix="">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><path d="M2.8 19.5v-1.2a6.2 6.2 0 0 1 12.4 0v1.2zM16 5.2a3.1 3.1 0 0 1 0 5.8M17 13.5a5.2 5.2 0 0 1 4.2 5.1v.9h-4" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label" data-fa="دانشجو" data-en="Students">دانشجو</span></div>
          </div>
          <div className="hero-stat" data-reveal="start" data-counter data-target="1000" data-prefix="+">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.8" /><path d="M12 6.5v5.8l3.8 2.1M7.5 2.7 5.8 4.4M16.5 2.7l1.7 1.7" /></svg>
            <div className="hero-stat-copy"><strong className="hero-stat-number">0</strong>
            <span className="hero-stat-label" data-fa="ساعت آموزش" data-en="Hours of learning">ساعت آموزش</span></div>
          </div>
        </div>
        </div>
      </div>
      <div className="code-stage" data-reveal="end" role="region" aria-label="نمایش زنده کد">
        <div className="code-glow" aria-hidden="true" />
        <div className="code-panel" id="codePanel">
          <div className="editor-topbar"><div className="window-dots" aria-hidden="true"><i /><i /><i /></div></div>
          <div className="editor-body">
            <pre className="code-content">
              <code id="codeText" aria-live="off" />
              {CODE_SAMPLES.map((sample, index) => <CodeSizer sample={sample} key={index} />)}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
