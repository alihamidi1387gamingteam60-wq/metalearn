'use client';

import { useLocale } from '@/hooks/use-locale';

export default function DashboardTicketsPage() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <section className="dashboard-recent dashboard-courses" aria-labelledby="dashboard-my-tickets-title">
      <h1 id="dashboard-my-tickets-title">{fa ? 'تیکت‌های من' : 'My tickets'}</h1>
      <p className="dashboard-recent__empty">
        {fa ? 'بخش تیکت‌ها هنوز به سامانه پشتیبانی متصل نشده است.' : 'Tickets are not connected to a support system yet.'}
      </p>
    </section>
  );
}
