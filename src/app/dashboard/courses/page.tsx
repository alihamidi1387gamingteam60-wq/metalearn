'use client';

import { useLocale } from '@/hooks/use-locale';

export default function DashboardCoursesPage() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <section className="dashboard-recent dashboard-courses" aria-labelledby="dashboard-courses-title">
      <h1 id="dashboard-courses-title">{fa ? 'دوره‌های من' : 'My courses'}</h1>
      <p className="dashboard-recent__empty">
        {fa ? 'بخش دوره‌ها هنوز به اطلاعات دوره متصل نشده است.' : 'Courses are not connected to course data yet.'}
      </p>
    </section>
  );
}
