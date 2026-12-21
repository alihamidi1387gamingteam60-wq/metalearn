'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon, type DashboardIconName } from './dashboard-icons';
import './dashboard.css';

const navigation: { icon: DashboardIconName; fa: string; en: string; href?: string }[] = [
  { icon: 'home', fa: 'پیشخوان', en: 'Overview', href: '/dashboard' },
  { icon: 'book', fa: 'دوره‌های من', en: 'My courses' },
  { icon: 'map', fa: 'رودمپ‌های من', en: 'My roadmaps' },
  { icon: 'wallet', fa: 'کیف پول من', en: 'My wallet' },
  { icon: 'orders', fa: 'سفارش‌های من', en: 'My orders' },
  { icon: 'ticket', fa: 'تیکت‌های من', en: 'My tickets' },
  { icon: 'user', fa: 'پروفایل', en: 'Profile', href: '/dashboard/profile' },
  { icon: 'shield', fa: 'امنیت', en: 'Security' },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { isSignedIn, sessionStatus, retrySession, profile, signOut } = useAuthUI();
  const { language } = useLocale();
  const pathname = usePathname(),
    router = useRouter();
  const [busy, setBusy] = useState(false);
  const fa = language === 'fa';
  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
      showToast(fa ? 'از حساب خارج شدید.' : 'Signed out.', 'success');
      router.push('/');
    } catch {
      showToast(fa ? 'خروج انجام نشد؛ دوباره تلاش کنید.' : 'Sign-out failed. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }
  if (sessionStatus === 'loading')
    return (
      <main className="dashboard-gate" role="status">
        <span className="dashboard-gate__spinner" />
        {fa ? 'در حال بررسی حساب کاربری…' : 'Checking your session…'}
      </main>
    );
  if (sessionStatus === 'error' && !isSignedIn)
    return (
      <main className="dashboard-gate">
        <div className="dashboard-gate__card">
          <DashboardIcon name="shield" />
          <h1>{fa ? 'بررسی حساب ممکن نشد' : 'Unable to check your account'}</h1>
          <p>
            {fa
              ? 'ارتباط با سرور برقرار نشد یا پاسخ معتبر دریافت نشد. دوباره تلاش کنید.'
              : 'The server could not be reached or returned an invalid response. Please retry.'}
          </p>
          <button className="dash-button" type="button" onClick={retrySession}>
            {fa ? 'تلاش دوباره' : 'Try again'}
          </button>
        </div>
      </main>
    );
  if (!isSignedIn)
    return (
      <main className="dashboard-gate">
        <div className="dashboard-gate__card">
          <DashboardIcon name="shield" />
          <h1>{fa ? 'ابتدا وارد حساب شو' : 'Sign in to continue'}</h1>
          <p>
            {fa ? 'برای دسترسی به پنل شخصی، وارد حساب کاربری خودت شو.' : 'Sign in to access your personal dashboard.'}
          </p>
          <Link className="dash-button" href="/login">
            {fa ? 'ورود به حساب' : 'Sign in'}
          </Link>
        </div>
      </main>
    );
  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <div className="dashboard-breadcrumb">
          <Link href="/">{fa ? 'خانه' : 'Home'}</Link>
          <span>/</span>
          <span>{fa ? 'پنل کاربری' : 'Dashboard'}</span>
          <span className="dashboard-breadcrumb__end">
            {fa ? 'فضای یادگیری شما' : 'YOUR LEARNING SPACE'} <i />
          </span>
        </div>
        <div className="dashboard-grid">
          <aside className="dashboard-sidebar">
            <div className="dashboard-user">
              <span className="dashboard-user__avatar">
                <DashboardIcon name="user" />
              </span>
              <div className="dashboard-user__identity">
                <span>{fa ? 'حساب کاربری' : 'YOUR ACCOUNT'}</span>
                <strong>{profile.fullName}</strong>
                <small>
                  <i />
                  {fa ? 'حساب فعال' : 'Active account'}
                </small>
              </div>
            </div>
            <div className="dashboard-sidebar__label">
              {fa ? 'منوی کاربری' : 'YOUR MENU'}
              <span>✦</span>
            </div>
            <nav className="dashboard-nav" aria-label={fa ? 'منوی پنل کاربری' : 'Account dashboard navigation'}>
              {navigation.map((item) =>
                item.href ? (
                  <Link
                    key={item.fa}
                    href={item.href}
                    className={`dashboard-nav__item${pathname === item.href ? ' is-active' : ''}`}
                    aria-current={pathname === item.href ? 'page' : undefined}
                  >
                    <DashboardIcon name={item.icon} />
                    <span>{fa ? item.fa : item.en}</span>
                    {pathname === item.href && <i />}
                  </Link>
                ) : (
                  <button
                    key={item.fa}
                    type="button"
                    disabled
                    className="dashboard-nav__item dashboard-nav__item--disabled"
                    title={fa ? 'این بخش هنوز آماده نیست' : 'Not available yet'}
                  >
                    <DashboardIcon name={item.icon} />
                    <span>{fa ? item.fa : item.en}</span>
                    <small>{fa ? 'به‌زودی' : 'SOON'}</small>
                  </button>
                ),
              )}
            </nav>
            <div className="dashboard-sidebar__bottom">
              <button
                type="button"
                className="dashboard-nav__item dashboard-nav__logout"
                disabled={busy}
                onClick={() => void logout()}
              >
                <DashboardIcon name="logout" />
                <span>{fa ? 'خروج از حساب' : 'Sign out'}</span>
              </button>
            </div>
          </aside>
          <div className="dashboard-main">{children}</div>
        </div>
        <div className="dashboard-footer">
          <span>
            META LEARN <b>✦</b> ACADEMY
          </span>
          <span>{fa ? 'برای مسیر یادگیری تو ساخته شده' : 'MADE FOR YOUR LEARNING JOURNEY'}</span>
        </div>
      </div>
    </main>
  );
}
