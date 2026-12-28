'use client';

import {useEffect, useRef, useState} from 'react';
import './hero-code-editor.css';

// A visual metaphor for the learning journey, not executable application code.
export const HERO_JOURNEY_CODE = `const journey = await metaLearn.learn();

if (journey.coursesCompleted) {
  const skills = await buildProjects();
  createValue(skills);
  earnWithSkills(skills);
}

// Learn. Build. Shape your future.`;

const TOKEN = /(\/\/.*$|\b(?:const|await|if)\b)/g;
function highlight(line: string) {
  return line.split(TOKEN).map((part, index) => {
    const kind = part.startsWith('//') ? 'comment' : /^(const|await|if)$/.test(part) ? 'keyword' : '';
    return kind ? <span className={`hero-editor__${kind}`} key={index}>{part}</span> : part;
  });
}

function CodeRows({value, caret = false}: {value: string; caret?: boolean}) {
  const lines = value.split('\n');
  return <>{lines.map((line, index) => <span className="hero-editor__line" key={index}>
    <span className="hero-editor__line-number">{String(index + 1).padStart(2, '0')}</span>
    <span className="hero-editor__line-text">{highlight(line)}{caret && index === lines.length - 1 && <span className="hero-editor__caret" />}</span>
  </span>)}</>;
}

export function HeroCodeEditor({fa}: {fa: boolean}) {
  const [text, setText] = useState(HERO_JOURNEY_CODE);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let position = 0;
    let onScreen = true;
    let reduced = !!media?.matches;
    let stopped = false;
    const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
    const tick = () => {
      if (stopped || media?.matches || document.hidden || !onScreen) return;
      if (position >= HERO_JOURNEY_CODE.length) {
        timer = setTimeout(() => { position = 0; setText(''); tick(); }, 3500);
      } else {
        position++;
        setText(HERO_JOURNEY_CODE.slice(0, position));
        timer = setTimeout(tick, 45);
      }
    };
    const sync = () => {
      clear();
      if (media?.matches) { reduced = true; position = HERO_JOURNEY_CODE.length; setText(HERO_JOURNEY_CODE); return; }
      if (reduced) { reduced = false; position = 0; }
      if (!document.hidden && onScreen) tick();
    };
    position = media?.matches ? HERO_JOURNEY_CODE.length : 0;
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
      sync();
    }) : null;
    if (editorRef.current) observer?.observe(editorRef.current);
    document.addEventListener('visibilitychange', sync);
    media?.addEventListener('change', sync);
    timer = setTimeout(sync, 0);
    return () => { stopped = true; clear(); observer?.disconnect(); document.removeEventListener('visibilitychange', sync); media?.removeEventListener('change', sync); };
  }, []);

  return <div className="hero-editor" ref={editorRef} role="img" aria-label={fa ? 'یادگیری در متالرن، ساخت پروژه و خلق فرصت با مهارت‌ها' : 'Learn with MetaLearn, build projects and create opportunities with your skills'}>
    <div className="hero-editor__topbar" aria-hidden="true"><span className="hero-editor__dots"><i /><i /><i /></span><span className="hero-editor__filename">journey.ts</span><span className="hero-editor__language">TS</span></div>
    <div className="hero-editor__body" aria-hidden="true" dir="ltr">
      <pre className="hero-editor__code"><span className="hero-editor__sizer"><CodeRows value={HERO_JOURNEY_CODE} /></span><code><CodeRows value={text} caret /></code></pre>
    </div>
    <div className="hero-editor__footer" aria-hidden="true"><span>● &nbsp; main</span><span>MetaLearn &nbsp; ✦ &nbsp; build your future</span></div>
  </div>;
}
