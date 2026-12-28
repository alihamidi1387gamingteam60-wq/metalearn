'use client';

import Link from 'next/link';
import {useLocale} from '@/hooks/use-locale';
import { CourseShowcase } from '@/features/courses/components/CourseShowcase';
import { SectionTitle } from '@/components/ui/section-title/SectionTitle';
import { sectionTitle } from '@/config/sections';
import { Testimonials } from '@/features/home-testimonials/Testimonials';
import { LatestPodcasts } from '@/features/home-podcasts/LatestPodcasts';

function CoursesSection() {
  return (
    <section className="mock-section" id="courses">
      <div className="section-inner">
        <SectionTitle {...sectionTitle('courses')} reveal="start" />
        <CourseShowcase />
      </div>
    </section>
  );
}

function CategoriesSection() {
  return (
    <section className="mock-section" id="categories">
      <div className="section-inner">
        <SectionTitle {...sectionTitle('categories')} reveal="start" />
        <div className="project-grid" aria-hidden="true">
          <article className="mock-project" data-reveal="end"><i className="project-art art-one" /><span className="mock-lines"><i /><i /></span></article>
          <article className="mock-project" data-reveal="end"><i className="project-art art-two" /><span className="mock-lines"><i /><i /></span></article>
          <article className="mock-project" data-reveal="end"><i className="project-art art-three" /><span className="mock-lines"><i /><i /></span></article>
        </div>
      </div>
    </section>
  );
}

function ExperienceSection() {
  return (
    <section className="mock-section" id="experience">
      <div className="section-inner">
        <SectionTitle {...sectionTitle('experience')} reveal="start" />
        <div className="timeline-skeleton" aria-hidden="true">
          <i className="timeline-track" data-reveal="fade" />
          {Array.from({ length: 3 }, (_, index) => <div className="timeline-item" data-reveal="start" key={index}><i className="timeline-dot" /><span className="mock-lines"><i /><i /><i /></span></div>)}
        </div>
      </div>
    </section>
  );
}

function ContactSection() {
  return (
    <section className="mock-section" id="contact">
      <div className="section-inner">
        <SectionTitle {...sectionTitle('contact')} reveal="start" />
        <div className="contact-skeleton" data-reveal="end" data-reveal-group aria-hidden="true"><i data-reveal-item="start" /><i data-reveal-item="start" /><i data-reveal-item="start" /><i className="contact-send" data-reveal-item="start" /></div>
      </div>
    </section>
  );
}

export function PortfolioSections() {
  const {language}=useLocale();
  return <div className="mock-sections"><CoursesSection /><section className="mock-section" id="metacasts"><div className="section-inner"><div className="metacasts-heading"><SectionTitle {...sectionTitle('metacasts')} reveal="start" /><Link href="/podcasts" className="latest-podcasts__listen ui-button-sheen metacasts-heading__link" data-reveal="end">{language==='fa'?'همه پادکست‌ها':'All podcasts'}</Link></div><LatestPodcasts /></div></section><Testimonials /><CategoriesSection /><ExperienceSection /><ContactSection /></div>;
}
