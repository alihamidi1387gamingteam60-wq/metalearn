'use client';

import Link from 'next/link';
import { PodcastNotifications } from '@/features/administration/podcasts/PodcastNotifications';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon, type DashboardIconName } from './dashboard-icons';

const stats: { icon: DashboardIconName; fa: string; en: string }[] = [
  { icon: 'book', fa: 'دوره‌های تکمیل‌شده', en: 'Completed courses' },
  { icon: 'check', fa: 'جلسات تکمیل‌شده', en: 'Completed lessons' },
  { icon: 'orders', fa: 'نظرهای ثبت‌شده', en: 'Reviews submitted' },
  { icon: 'clock', fa: 'زمان یادگیری (دقیقه)', en: 'Learning time (minutes)' },
];
export function DashboardOverview() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <>
      <section className="dashboard-hero">
        <div className="dashboard-hero__content">
          <span className="dashboard-hero__tag">
            <DashboardIcon name="spark" />
            {fa ? 'فضای شخصی شما' : 'YOUR PERSONAL SPACE'}
          </span>
          <h2>
            {fa ? 'مسیر یادگیری،' : 'Your learning journey,'}
            <br />
            <em>{fa ? 'از اینجا شروع می‌شه.' : 'starts right here.'}</em>
          </h2>
          <p>
            {fa
              ? 'این فضای توئه؛ جایی برای دنبال کردن یادگیری و مدیریت حساب کاربری‌ات.'
              : 'A space to follow your learning and manage your account.'}
          </p>
        </div>
        <div className="dashboard-hero__art" aria-hidden="true">
          <span className="dashboard-hero__orbit dashboard-hero__orbit--one" />
          <span className="dashboard-hero__orbit dashboard-hero__orbit--two" />
          <span className="dashboard-hero__orb">
            <DashboardIcon name="spark" />
          </span>
          <span className="dashboard-hero__spark dashboard-hero__spark--one">✳</span>
          <span className="dashboard-hero__spark dashboard-hero__spark--two">✦</span>
        </div>
      </section>
      <PodcastNotifications />
      <section className="dashboard-stats" aria-label={fa ? 'آمار یادگیری' : 'Learning statistics'}>
        {stats.map((stat) => (
          <div className="dashboard-stat" key={stat.en}>
            <span className="dashboard-stat__icon"><DashboardIcon name={stat.icon} /></span>
            <h2>{fa ? stat.fa : stat.en}</h2>
            <strong aria-label={fa ? 'صفر نمایشی؛ آمار واقعی هنوز آماده نیست' : 'Placeholder zero; actual statistics are not available yet'}>0</strong>
          </div>
        ))}
      </section>
      <section className="dashboard-recent" aria-labelledby="dashboard-recent-title">
        <div className="dashboard-recent__heading">
          <h2 id="dashboard-recent-title">{fa ? 'اخیراً مشاهده‌شده' : 'Recently viewed'}</h2>
          <Link href="/dashboard/courses" className="dashboard-recent__link" aria-label={fa ? 'رفتن به دوره‌های من' : 'Go to my courses'} title={fa ? 'دوره‌های من' : 'My courses'}>
            <DashboardIcon name="arrow" />
          </Link>
        </div>
        <p className="dashboard-recent__empty">{fa ? 'دوره‌ای برای نمایش وجود ندارد.' : 'There are no courses to display.'}</p>
      </section>
      <section className="dashboard-recent" aria-labelledby="dashboard-tickets-title">
        <div className="dashboard-recent__heading">
          <h2 id="dashboard-tickets-title">{fa ? 'تیکت‌های من' : 'My tickets'}</h2>
          <Link href="/dashboard/tickets" className="dashboard-recent__link" aria-label={fa ? 'رفتن به تیکت‌های من' : 'Go to my tickets'} title={fa ? 'تیکت‌های من' : 'My tickets'}>
            <DashboardIcon name="arrow" />
          </Link>
        </div>
        <p className="dashboard-recent__empty">{fa ? 'تیکتی برای نمایش وجود ندارد.' : 'There are no tickets to display.'}</p>
      </section>
    </>
  );
}
