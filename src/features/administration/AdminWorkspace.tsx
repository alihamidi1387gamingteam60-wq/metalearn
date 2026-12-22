'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { Icon } from '@/components/ui/icon/Icon';
import { DashboardIcon, type DashboardIconName } from '@/features/dashboard/dashboard-icons';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { AdministrationPage } from './AdministrationPage';
import { UsersPage } from './UsersPage';
import '@/features/dashboard/dashboard.css';
import './administration.css';

const links: { tab: 'users'|'admins'|'candidates'|'audit'; fa:string; en:string; icon:DashboardIconName }[] = [
  { tab:'users', fa:'کاربران', en:'Users', icon:'user' },
  { tab:'admins', fa:'ادمین‌ها', en:'Administrators', icon:'user' },
  { tab:'candidates', fa:'انتصاب ادمین', en:'Appoint admin', icon:'plus' },
  { tab:'audit', fa:'گزارش دسترسی', en:'Access audit', icon:'shield' }
];
const future: { fa:string; en:string; icon:DashboardIconName }[] = [
  {fa:'دوره‌ها',en:'Courses',icon:'book'}, {fa:'مدرسان',en:'Teachers',icon:'user'}, {fa:'مقالات',en:'Articles',icon:'orders'}, {fa:'پادکست‌ها',en:'Podcasts',icon:'spark'}, {fa:'سفارش‌ها',en:'Orders',icon:'orders'}, {fa:'مالی',en:'Finance',icon:'wallet'}, {fa:'تیکت‌ها',en:'Tickets',icon:'ticket'}, {fa:'گزارش‌ها',en:'Reports',icon:'clock'}, {fa:'تنظیمات',en:'Settings',icon:'shield'}
];
export function AdminWorkspace({ tab }: { tab:'users'|'admins'|'candidates'|'audit' }) {
  const { profile } = useAuthUI(); const { language } = useLocale(); const fa = language === 'fa';
  const [menuOpen, setMenuOpen] = useState(false);
  return <main className="dashboard-page admin-workspace"><div className="dashboard-container">
    <div className="dashboard-breadcrumb"><Link href="/">{fa ? 'خانه' : 'Home'}</Link><span>/</span><span>{fa ? 'پنل مدیریت' : 'Administration'}</span></div>
    <div className="dashboard-grid"><aside className={`dashboard-sidebar${menuOpen ? ' is-menu-open' : ''}`}>
      <div className="dashboard-user"><span className="dashboard-user__avatar"><AccountAvatar avatarId={profile.avatarId} avatarPhotoKey={profile.avatarPhotoKey} loading="eager" /></span><div className="dashboard-user__identity"><strong>{profile.fullName || (fa ? 'مدیریت سایت' : 'Site management')}</strong><small><i />{fa ? 'فضای مدیریت' : 'Management workspace'}</small></div></div>
      <button className="dashboard-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="admin-menu" onClick={() => setMenuOpen(v => !v)}><span>{fa ? 'منوی مدیریت' : 'Management menu'}</span><span aria-hidden="true">{menuOpen ? '−' : '+'}</span></button>
      <div id="admin-menu" className="dashboard-menu"><nav className="dashboard-nav" aria-label={fa ? 'منوی مدیریت' : 'Administration navigation'}>
        {links.map(item => <Link key={item.tab} href={`/admin/${item.tab}`} onClick={() => setMenuOpen(false)} className={`dashboard-nav__item${tab === item.tab ? ' is-active' : ''}`} aria-current={tab === item.tab ? 'page' : undefined}><DashboardIcon name={item.icon} /><span>{fa ? item.fa : item.en}</span>{tab === item.tab && <i />}</Link>)}
        {future.map(item => <button key={item.en} type="button" className="dashboard-nav__item dashboard-nav__item--disabled" disabled><DashboardIcon name={item.icon} /><span>{fa ? item.fa : item.en}</span><small>{fa ? 'به‌زودی' : 'Soon'}</small></button>)}
      </nav><div className="dashboard-sidebar__bottom"><Link href="/dashboard" className="dashboard-nav__item"><DashboardIcon name="home" /><span>{fa ? 'بازگشت به پیشخوان' : 'Personal dashboard'}</span></Link></div></div>
    </aside><div className="dashboard-main"><header className="dashboard-toolbar" aria-label={fa ? 'ابزارهای مدیریت' : 'Management tools'}><div className="dashboard-toolbar__search" role="search"><input type="search" disabled aria-label={fa ? 'جستجو به‌زودی' : 'Search coming soon'} placeholder={fa ? 'جستجو در مدیریت · به‌زودی' : 'Search management · coming soon'} /></div><div className="dashboard-toolbar__actions"><button type="button" onClick={() => document.getElementById('openTheme')?.click()} aria-label={fa ? 'تغییر تم' : 'Change theme'}><Icon name="gear" /></button><button type="button" onClick={() => document.getElementById('languageToggle')?.click()} aria-label={fa ? 'تغییر زبان' : 'Change language'}>{fa ? 'EN' : 'فا'}</button></div></header>
      <div className="admin-workspace__heading"><span>{fa ? 'مدیریت سایت' : 'SITE MANAGEMENT'}</span><h1>{fa ? 'پنل مدیریت' : 'Administration'}</h1><p>{fa ? 'مدیریت ادمین‌ها و دسترسی‌های سایت' : 'Manage administrators and access'}</p></div>
      {tab === 'users' ? <UsersPage /> : <AdministrationPage key={tab} tab={tab} />}
    </div></div>
  </div></main>;
}
