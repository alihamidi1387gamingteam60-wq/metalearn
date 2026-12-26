'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { testimonials, testimonialRowCount } from './content';
import './testimonials.css';

// A complete group must cover the container: the second group fills its place
// while the first travels one group-width, in either animation direction.
export function repetitionsForWidth(rowWidth: number, sequenceWidth: number): number {
 return rowWidth > 0 && sequenceWidth > 0 ? Math.max(1, Math.ceil(rowWidth / sequenceWidth)) : 4;
}

export function Testimonials() {
 const { language } = useLocale();
 const spotlight = useRef<HTMLDivElement>(null);
 const [repetitions, setRepetitions] = useState<number[]>(() => Array(testimonialRowCount).fill(4));
 useLayoutEffect(() => {
  const container = spotlight.current;
  if (!container) return;
  const rows = [...container.querySelectorAll<HTMLElement>(':scope > .spotlight-base:not(.spotlight-bright) > .home-testimonials__row')];
  const sequences = rows.map(row => row.querySelector<HTMLElement>('.home-testimonials__sequence'));
  const measure = () => {
   const next = rows.map((row, index) => repetitionsForWidth(row.getBoundingClientRect().width, sequences[index]?.getBoundingClientRect().width ?? 0));
   setRepetitions(previous => next.every((count, index) => count === previous[index]) ? previous : next);
  };
  measure();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  rows.forEach(row => observer?.observe(row));
  sequences.forEach(sequence => { if (sequence) observer?.observe(sequence); });
  window.addEventListener('resize', measure);
  let active = true;
  void document.fonts?.ready.then(() => { if (active) measure(); });
  return () => { active = false; observer?.disconnect(); window.removeEventListener('resize', measure); };
 }, [language]);
 const rows = Array.from({ length: testimonialRowCount }, (_, row) => testimonials.filter((_, index) => index % testimonialRowCount === row));
 return <section id="testimonials" className="home-testimonials" aria-label={language === 'fa' ? 'نظرات شما' : 'Your thoughts'}>
  <div ref={spotlight} className="section-inner spotlight-area home-testimonials__spotlight" data-spotlight data-spotlight-radius="165">
  {[false, true].map(bright => <div key={String(bright)} className={`spotlight-base home-testimonials__rows${bright ? ' spotlight-bright' : ''}`} aria-hidden={bright ? true : undefined}>
   {rows.map((row, index) => <div className="home-testimonials__row" key={index}>
    <div className="home-testimonials__track">
     {[0, 1].map(copy => <div className="home-testimonials__group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
      {Array.from({ length: repetitions[index] }, (_, repetition) => <div className="home-testimonials__sequence" key={repetition} aria-hidden={repetition > 0 ? true : undefined}>
       {row.map(item => <span className="home-testimonials__quote" key={item.fa} dir="auto">{item[language]}</span>)}
      </div>)}
     </div>)}
    </div>
   </div>)}
  </div>)}
  </div>
 </section>;
}
