'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { testimonials, testimonialRowCount } from './content';
import './testimonials.css';

const stats = [
 { value: testimonials.length, label: { fa: 'دیدگاه نمایشی', en: 'Sample thoughts' } },
 { value: testimonialRowCount, label: { fa: 'ردیف دیدگاه', en: 'Rows of thoughts' } },
 { value: 2, label: { fa: 'زبان نمایش', en: 'Display languages' } },
] as const;

export function Testimonials() {
 const { language } = useLocale();
 const section = useRef<HTMLElement>(null);
 const [progress, setProgress] = useState(0);
 useEffect(() => {
  const el = section.current;
  if (!el) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, observer: IntersectionObserver | undefined, started = false;
  const start = () => {
   if (started) return;
   started = true;
   observer?.disconnect();
   if (motion.matches) { setProgress(1); return; }
   let startTime: number | undefined;
   const tick = (time: number) => {
    startTime ??= time;
    const elapsed = Math.min((time - startTime) / 1600, 1);
    setProgress(1 - (1 - elapsed) ** 3);
    if (elapsed < 1) frame = requestAnimationFrame(tick);
   };
   frame = requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
   observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) start(); }, { threshold: 0.25 });
   observer.observe(el);
  } else start();
  const onMotionChange = () => { if (motion.matches && started) { cancelAnimationFrame(frame); setProgress(1); } };
  motion.addEventListener('change', onMotionChange);
  return () => { observer?.disconnect(); cancelAnimationFrame(frame); motion.removeEventListener('change', onMotionChange); };
 }, []);
 const rows = Array.from({ length: testimonialRowCount }, (_, row) => testimonials.filter((_, index) => index % testimonialRowCount === row));
 return <section ref={section} className="home-testimonials" aria-label={language === 'fa' ? 'دیدگاه‌های نمایشی درباره یادگیری' : 'Sample thoughts about learning'}>
  <div className="home-testimonials__rows">
   {rows.map((row, index) => <div className="home-testimonials__row" key={index}>
    <div className="home-testimonials__track">
     {[0, 1].map(copy => <div className="home-testimonials__group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
      {row.map(item => <span className="home-testimonials__quote" key={item.fa} dir="auto">{item[language]}</span>)}
     </div>)}
    </div>
   </div>)}
  </div>
  <div className="home-testimonials__stats" aria-label={language === 'fa' ? 'درباره این بخش' : 'About this section'}>
   {stats.map(stat => <div className="home-testimonials__stat" key={stat.label.en}>
    <strong aria-label={new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(stat.value)}>{new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(Math.round(stat.value * progress))}</strong>
    <span>{stat.label[language]}</span>
   </div>)}
  </div>
 </section>;
}
