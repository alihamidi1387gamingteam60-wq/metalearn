'use client';

import Link from 'next/link';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon, type DashboardIconName } from './dashboard-icons';

const cards: { icon: DashboardIconName; fa: string; en: string; detailFa: string; detailEn: string; num: string }[] = [
  {
    icon: 'book',
    fa: 'دوره‌های من',
    en: 'My courses',
    detailFa: 'مسیر یادگیری شما',
    detailEn: 'Your learning journey',
    num: '01',
  },
  {
    icon: 'map',
    fa: 'رودمپ‌های من',
    en: 'My roadmaps',
    detailFa: 'قدم‌های بعدی شما',
    detailEn: 'Your next steps',
    num: '02',
  },
  {
    icon: 'wallet',
    fa: 'کیف پول',
    en: 'My wallet',
    detailFa: 'مدیریت موجودی',
    detailEn: 'Manage your balance',
    num: '03',
  },
  {
    icon: 'ticket',
    fa: 'تیکت‌های من',
    en: 'My tickets',
    detailFa: 'ارتباط با پشتیبانی',
    detailEn: 'Get support',
    num: '04',
  },
];
export function DashboardOverview() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <>
      <div className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">
            <i /> {fa ? 'پیشخوان شما' : 'YOUR DASHBOARD'}
          </span>
          <h1>{fa ? 'پنل کاربری' : 'Your dashboard'}</h1>
          <p>
            {fa
              ? 'همه چیز برای ادامه مسیر یادگیری، یک‌جا کنار تو.'
              : 'Everything you need for your learning journey, in one place.'}
          </p>
        </div>
        <span className="dashboard-heading__index">
          DASHBOARD <b>/ 01</b>
        </span>
      </div>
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
          <Link href="/dashboard/profile" className="dash-button">
            {fa ? 'مشاهده پروفایل' : 'View profile'}
            <DashboardIcon name="arrow" />
          </Link>
        </div>
        <div className="dashboard-hero__art" aria-hidden="true">
          <span className="dashboard-hero__orbit dashboard-hero__orbit--one" />
          <span className="dashboard-hero__orbit dashboard-hero__orbit--two" />
          <span className="dashboard-hero__orb">
            <DashboardIcon name="spark" />
          </span>
          <span className="dashboard-hero__spark dashboard-hero__spark--one">✳</span>
          <span className="dashboard-hero__spark dashboard-hero__spark--two">✦</span>
          <span className="dashboard-hero__coordinates">
            LEARN
            <br />
            GROW
            <br />
            REPEAT.
          </span>
        </div>
      </section>
      <section className="dashboard-section">
        <div className="dashboard-section__heading">
          <div>
            <span className="dashboard-section__eyebrow">
              YOUR SPACE <b>— 01</b>
            </span>
            <h2>{fa ? 'دسترسی سریع' : 'Quick access'}</h2>
            <p>
              {fa
                ? 'بخش‌های پنل شما، به مرور اینجا فعال می‌شوند.'
                : 'Your dashboard sections will appear here as they become available.'}
            </p>
          </div>
          <span className="dashboard-section__ornament">✳</span>
        </div>
        <div className="dashboard-cards">
          {cards.map((card) => (
            <div className="dashboard-card" key={card.num}>
              <div className="dashboard-card__top">
                <span className="dashboard-card__icon">
                  <DashboardIcon name={card.icon} />
                </span>
                <span className="dashboard-card__num">{card.num} / 04</span>
              </div>
              <h3>{fa ? card.fa : card.en}</h3>
              <p>{fa ? card.detailFa : card.detailEn}</p>
              <div className="dashboard-card__bottom">
                <span>{fa ? 'به‌زودی' : 'COMING SOON'}</span>
                <span>↗</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="dashboard-profile-prompt">
        <span className="dashboard-profile-prompt__icon">
          <DashboardIcon name="user" />
        </span>
        <div>
          <span className="dashboard-section__eyebrow">ACCOUNT SETTINGS</span>
          <h2>{fa ? 'حساب تو، اطلاعات تو' : 'Your account, your details'}</h2>
          <p>
            {fa
              ? 'اطلاعات و راه‌های ارتباطی حسابت رو در پروفایل ببین و مدیریت کن.'
              : 'View and manage your account and contact details in your profile.'}
          </p>
        </div>
        <Link href="/dashboard/profile">
          {fa ? 'رفتن به پروفایل' : 'Go to profile'} <DashboardIcon name="arrow" />
        </Link>
      </section>
    </>
  );
}
