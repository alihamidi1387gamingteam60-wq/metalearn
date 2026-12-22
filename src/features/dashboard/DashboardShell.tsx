'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { currentUser } from '@/features/auth/auth-api';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon, type DashboardIconName } from './dashboard-icons';
import './dashboard.css';

const navigation: { icon: DashboardIconName; fa: string; en: string; href?: string }[] = [
  { icon: 'home', fa: 'خانه', en: 'Home', href: '/dashboard' },
  { icon: 'book', fa: 'دوره‌های من', en: 'My courses', href: '/dashboard/courses' },
  { icon: 'map', fa: 'رودمپ‌های من', en: 'My roadmaps' },
  { icon: 'wallet', fa: 'کیف پول من', en: 'My wallet', href: '/dashboard/wallet' },
  { icon: 'orders', fa: 'سفارش‌های من', en: 'My orders' },
  { icon: 'ticket', fa: 'تیکت‌های من', en: 'My tickets', href: '/dashboard/tickets' },
  { icon: 'user', fa: 'پروفایل', en: 'Profile', href: '/dashboard/profile' },
  { icon: 'shield', fa: 'امنیت', en: 'Security', href: '/dashboard/security' },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { isSignedIn, sessionStatus, retrySession, profile, signOut } = useAuthUI();
  const { language } = useLocale();
  const pathname = usePathname(),
    router = useRouter();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    let active = true;
    if (!isSignedIn) return;
    void currentUser().then(user => { if (active) setIsOwner(user?.roles?.includes('owner') === true); }).catch(() => { if (active) setIsOwner(false); });
    return () => { active = false; };
  }, [isSignedIn]);
  const fa = language === 'fa';
  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
      showToast({ fa: 'از حساب خارج شدید.', en: 'Signed out.' }, 'success');
      router.push('/');
    } catch {
      showToast({ fa: 'خروج انجام نشد؛ دوباره تلاش کنید.', en: 'Sign-out failed. Please try again.' }, 'error');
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
        </div>
        <div className="dashboard-grid">
          <aside className={`dashboard-sidebar${menuOpen ? ' is-menu-open' : ''}`}>
            <div className="dashboard-user">
              <span className="dashboard-user__avatar">
                <AccountAvatar avatarId={profile.avatarId} avatarPhotoKey={profile.avatarPhotoKey} loading="eager" />
              </span>
              <div className="dashboard-user__identity">
                <strong>{profile.fullName}</strong>
                <small>
                  <i />
                  {fa ? 'حساب فعال' : 'Active account'}
                </small>
              </div>
            </div>
            <button className="dashboard-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="dashboard-menu" onClick={() => setMenuOpen(open => !open)}>
              <span>{fa ? 'منوی پنل' : 'Dashboard menu'}</span>
              <span aria-hidden="true">{menuOpen ? '−' : '+'}</span>
            </button>
            <div id="dashboard-menu" className="dashboard-menu">
              <nav className="dashboard-nav" aria-label={fa ? 'منوی پنل کاربری' : 'Account dashboard navigation'}>
                {navigation.map((item) =>
                  item.href ? (
                    <Link
                      key={item.fa}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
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
              {isOwner && <nav className="dashboard-nav" aria-label={fa ? 'مدیریت' : 'Administration'}><Link href="/dashboard/admin" className={`dashboard-nav__item${pathname.startsWith('/dashboard/admin') ? ' is-active' : ''}`} onClick={() => setMenuOpen(false)}><DashboardIcon name="shield" /><span>{fa ? 'پنل ادمین' : 'Admin panel'}</span></Link></nav>}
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
            </div>
          </aside>
          <div className="dashboard-main">
            <header className="dashboard-toolbar" aria-label={fa ? 'ابزارهای پنل' : 'Dashboard tools'}>
              <div className="dashboard-toolbar__search" role="search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 4 4" /></svg>
                <input type="search" disabled aria-label={fa ? 'جستجو (به‌زودی)' : 'Search (coming soon)'} placeholder={fa ? 'جستجو در پنل · به‌زودی' : 'Search dashboard · coming soon'} />
              </div>
              <div className="dashboard-toolbar__actions">
                <button type="button" onClick={() => document.getElementById('openTheme')?.click()} aria-label={fa ? 'تغییر تم' : 'Change theme'} title={fa ? 'تغییر تم' : 'Change theme'}><Icon name="gear" /></button>
                <button type="button" onClick={() => document.getElementById('languageToggle')?.click()} aria-label={fa ? 'تغییر زبان به انگلیسی' : 'Switch language to Persian'} title={fa ? 'تغییر زبان' : 'Change language'}>{fa ? 'EN' : 'فا'}</button>
                <button type="button" disabled aria-label={fa ? 'سبد خرید (به‌زودی)' : 'Cart (coming soon)'} title={fa ? 'سبد خرید به‌زودی' : 'Cart coming soon'}><Icon name="cart" /></button>
                <button type="button" disabled aria-label={fa ? 'اعلان‌ها (به‌زودی)' : 'Notifications (coming soon)'} title={fa ? 'اعلان‌ها به‌زودی' : 'Notifications coming soon'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9ZM10 20h4" /></svg></button>
              </div>
            </header>
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
