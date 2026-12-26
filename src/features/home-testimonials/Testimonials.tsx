'use client';

import { useLocale } from '@/hooks/use-locale';
import { testimonials, testimonialRowCount } from './content';
import './testimonials.css';

export function Testimonials() {
 const { language } = useLocale();
 const rows = Array.from({ length: testimonialRowCount }, (_, row) => testimonials.filter((_, index) => index % testimonialRowCount === row));
 return <section id="testimonials" className="home-testimonials" aria-label={language === 'fa' ? 'نظرات شما' : 'Your thoughts'}>
  <div className="home-testimonials__rows">
   {rows.map((row, index) => <div className="home-testimonials__row" key={index}>
    <div className="home-testimonials__track">
     {[0, 1].map(copy => <div className="home-testimonials__group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
      {row.map(item => <span className="home-testimonials__quote" key={item.fa} dir="auto">{item[language]}</span>)}
     </div>)}
    </div>
   </div>)}
  </div>
 </section>;
}
