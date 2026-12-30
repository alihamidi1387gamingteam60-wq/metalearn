'use client';
import {guardedPush,guardedReplace} from '@/lib/navigation/guarded-navigation';
import {CommentsAdminPage} from './CommentsAdminPage';
import {CommentDetailPage} from './CommentDetailPage';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { Icon } from '@/components/ui/icon/Icon';
import { DashboardIcon, type DashboardIconName } from '@/features/dashboard/dashboard-icons';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { AdministrationPage } from './AdministrationPage';
import { UsersPage } from './UsersPage';
import { UserDetailPage } from './UserDetailPage';
import { AdminRosterDetail } from './AdminRosterDetail';
import { AdminDetailPage } from './AdminDetailPage';
import { AuditDetailPage } from './AuditDetailPage';
import { PodcastEditPage } from './podcasts/PodcastEditPage';
import { PodcastDetailPage } from './podcasts/PodcastDetailPage';
import { PodcastsPage } from './podcasts/PodcastsPage';
import { ArticleDetailPage } from './articles/ArticleDetailPage';
import { ArticleDraftLoader } from './articles/ArticleDraftLoader';
import { ArticlesPage, type ArticleSection } from './articles/ArticlesPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { NotificationUnreadBadge } from '@/features/notifications/NotificationUnreadBadge';
import { NotificationDetailPage } from '@/features/notifications/NotificationDetailPage';
import '@/features/dashboard/dashboard.css';
import './administration.css';

const links: { tab: 'users'|'admins'|'candidates'; fa:string; en:string; icon:DashboardIconName }[] = [
  { tab:'users', fa:'کاربران', en:'Users', icon:'user' },
  { tab:'admins', fa:'ادمین‌ها', en:'Administrators', icon:'user' }
];
const future: { fa:string; en:string; icon:DashboardIconName }[] = [
  {fa:'دوره‌ها',en:'Courses',icon:'book'}, {fa:'مدرسان',en:'Teachers',icon:'user'}, {fa:'سفارش‌ها',en:'Orders',icon:'orders'}, {fa:'مالی',en:'Finance',icon:'wallet'}, {fa:'تیکت‌ها',en:'Tickets',icon:'ticket'}, {fa:'گزارش‌ها',en:'Reports',icon:'clock'}, {fa:'تنظیمات',en:'Settings',icon:'shield'}
];
export function AdminWorkspace({ tab, userId, notificationId, commentId, commentStatus = 'approved', commentMine = false, podcastId, podcastEdit, podcastSection = 'all', articleSection = 'all', articleInitialView='published', articleId, articleEdit, staffPermissions }: { tab:'users'|'admins'|'candidates'|'audit'|'podcasts'|'articles'|'notifications'|'comments'; userId?: string; notificationId?:string; commentId?:string; commentStatus?:'pending'|'approved'; commentMine?:boolean; podcastId?:string; podcastEdit?:boolean; podcastSection?:'mine'|'upload'|'queue'|'all'; articleSection?:ArticleSection; articleInitialView?:'published'|'pending'; articleId?:string; articleEdit?:boolean; staffPermissions?:string[] }) {
  const staff=staffPermissions!==undefined, canReadUsers=!staff || staffPermissions.includes('users:read');
  const { profile } = useAuthUI(); const { language } = useLocale(); const fa = language === 'fa';
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchRequest, setSearchRequest] = useState<{ value: string; id: number; immediate: boolean } | null>(null);
  const [searchError, setSearchError] = useState(false);
  const router = useRouter();
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSequence = useRef(0);
  const syncInitialSearch = useCallback((value: string) => setSearchText(value), []);
  const cancelTimer = () => { if (searchTimer.current !== null) { clearTimeout(searchTimer.current); searchTimer.current = null; } };
  useEffect(() => () => { if (searchTimer.current !== null) clearTimeout(searchTimer.current); }, [tab, userId]);
  // Refresh the server-verified menu after Owner changes grants. Backend remains authoritative
  // on every request, including while this snapshot is waiting for refresh.
  useEffect(() => {
    if (!staff) return;
    let lastRefresh = Date.now();
    const refresh = () => {
      if (document.hidden || Date.now() - lastRefresh < 5000) return;
      lastRefresh = Date.now(); router.refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [staff, router]);

  function dispatchSearch(value: string, immediate: boolean) {
    setSearchError(false);
    if (tab === 'users' && !userId) { setSearchRequest({ value, id: ++searchSequence.current, immediate }); return; }
    try { sessionStorage.setItem('admin-user-search', value); guardedPush(router,'/admin/users'); }
    catch { setSearchError(true); }
  }
  function updateSearch(value: string) {
    setSearchText(value);
    cancelTimer();
    if (tab === 'users' && !userId) { dispatchSearch(value.trim(), false); return; }
    if (value.trim()) searchTimer.current = setTimeout(() => { searchTimer.current = null; dispatchSearch(value.trim(), true); }, 500);
  }
  function searchUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); cancelTimer(); dispatchSearch(searchText.trim(), true);
  }
  return <main className="dashboard-page admin-workspace"><div className="dashboard-container">
    <div className="dashboard-breadcrumb"><Link href="/">{fa ? 'خانه' : 'Home'}</Link><span>/</span><span>{fa ? 'پنل مدیریت' : 'Administration'}</span></div>
    <div className="dashboard-grid"><aside className={`dashboard-sidebar${menuOpen ? ' is-menu-open' : ''}`}>
      <div className="dashboard-user"><span className="dashboard-user__avatar"><AccountAvatar avatarId={profile.avatarId} avatarPhotoKey={profile.avatarPhotoKey} loading="eager" /></span><div className="dashboard-user__identity"><strong>{profile.fullName || (fa ? 'مدیریت سایت' : 'Site management')}</strong><small><i />{fa ? 'فضای مدیریت' : 'Management workspace'}</small></div></div>
      <button className="dashboard-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="admin-menu" onClick={() => setMenuOpen(v => !v)}><span>{fa ? 'منوی مدیریت' : 'Management menu'}</span><span aria-hidden="true">{menuOpen ? '−' : '+'}</span></button>
      <div id="admin-menu" className="dashboard-menu"><nav className="dashboard-nav" aria-label={fa ? 'منوی مدیریت' : 'Administration navigation'}>
        {links.filter(item=>!staff || (item.tab==='users' && canReadUsers) || (item.tab==='admins' && staffPermissions.includes('admins:read'))).map(item => <Link key={item.tab} href={`/admin/${item.tab}`} onClick={() => setMenuOpen(false)} className={`dashboard-nav__item${tab === item.tab ? ' is-active' : ''}`} aria-current={tab === item.tab ? 'page' : undefined}><DashboardIcon name={item.icon} /><span>{fa ? item.fa : item.en}</span>{tab === item.tab && <i />}</Link>)}
        {<Link href={!staff || staffPermissions.includes('podcasts:update') || staffPermissions.includes('podcasts:edit-others') || staffPermissions.includes('podcasts:delete') ? '/admin/podcasts' : staffPermissions.includes('podcasts:approve') ? '/admin/podcasts/queue' : '/admin/podcasts/mine'} onClick={()=>setMenuOpen(false)} className={`dashboard-nav__item${tab==='podcasts'?' is-active':''}`} aria-current={tab==='podcasts'?'page':undefined}><DashboardIcon name="podcast" /><span>{fa?'پادکست‌ها':'Podcasts'}</span>{tab==='podcasts'&&<i />}</Link>}
        {(!staff || ['articles:update','articles:edit-others','articles:delete','articles:approve'].some(permission=>staffPermissions.includes(permission))) && <Link href={!staff || ['articles:update','articles:edit-others','articles:delete'].some(permission=>staffPermissions.includes(permission)) ? '/admin/articles' : staffPermissions.includes('articles:approve')?'/admin/articles/queue':'/admin/articles/mine'} onClick={()=>setMenuOpen(false)} className={`dashboard-nav__item${tab==='articles'?' is-active':''}`} aria-current={tab==='articles'?'page':undefined}><DashboardIcon name="article" /><span>{fa?'مقالات':'Articles'}</span>{tab==='articles'&&<i />}</Link>}
        {(!staff || staffPermissions.includes('comments:podcasts:moderate') || staffPermissions.includes('podcasts:update')) && <Link href="/admin/comments" onClick={()=>setMenuOpen(false)} className={`dashboard-nav__item${tab==='comments'?' is-active':''}`} aria-current={tab==='comments'?'page':undefined}><DashboardIcon name="ticket" /><span>{fa?'دیدگاه‌ها':'Comments'}</span>{tab==='comments'&&<i />}</Link>}
        {(!staff || staffPermissions.includes('access-audit:read')) && <Link href="/admin/audit" onClick={() => setMenuOpen(false)} className={`dashboard-nav__item${tab==='audit'?' is-active':''}`} aria-current={tab==='audit'?'page':undefined}><DashboardIcon name="shield" /><span>{fa?'گزارش دسترسی':'Access audit'}</span>{tab==='audit'&&<i />}</Link>}
        <Link href="/admin/notifications" className={`dashboard-nav__item${tab==='notifications'?' is-active':''}`} aria-current={tab==='notifications'?'page':undefined} onClick={() => setMenuOpen(false)}><DashboardIcon name="bell" /><span>{fa?'اعلان‌ها':'Notifications'}</span><NotificationUnreadBadge key={profile.userId??'anonymous'} userId={profile.userId} /></Link>
        {!staff && future.map(item => <button key={item.en} type="button" className="dashboard-nav__item dashboard-nav__item--disabled" disabled><DashboardIcon name={item.icon} /><span>{fa ? item.fa : item.en}</span><small>{fa ? 'به‌زودی' : 'Soon'}</small></button>)}
        <Link href="/dashboard" className="dashboard-nav__item" onClick={() => setMenuOpen(false)}><DashboardIcon name="home" /><span>{fa?'پیشخوان':'Dashboard'}</span></Link>
      </nav></div>
    </aside><div className="dashboard-main"><header className="dashboard-toolbar" aria-label={fa ? 'ابزارهای مدیریت' : 'Management tools'}>{canReadUsers && <form className="dashboard-toolbar__search admin-search" role="search" onSubmit={searchUsers}><button type="submit" aria-label={fa ? 'جست‌وجوی کاربران' : 'Search users'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 4 4" /></svg></button><input type="search" maxLength={120} value={searchText} onChange={event => updateSearch(event.target.value)} aria-label={fa ? 'جست‌وجوی کاربران' : 'Search users'} placeholder={staff && !staffPermissions.includes('users:contacts:read') ? (fa ? 'جست‌وجوی نام کاربر' : 'Search user name') : (fa ? 'جست‌وجوی نام، ایمیل یا شماره کاربر' : 'Search user name, email or phone')} /></form>}<div className="dashboard-toolbar__actions"><button type="button" className="dashboard-toolbar__theme" onClick={() => document.getElementById('openTheme')?.click()} aria-label={fa ? 'تغییر تم' : 'Change theme'}><Icon name="palette" /></button></div></header>
      {searchError && <p className="admin-search-error" role="alert">{fa ? 'جست‌وجو ممکن نشد؛ وارد بخش کاربران شو و دوباره تلاش کن.' : 'Search unavailable; open Users and try again.'}</p>}
      {tab === 'articles' ? (articleId?(articleEdit?<section className="administration-card content-management admin-content-page" dir={fa?'rtl':'ltr'}><ArticleDraftLoader key={articleId} id={articleId} owner={!staff} edit onComplete={()=>{const from=new URLSearchParams(window.location.search).get('from');guardedReplace(router,from==='mine'?'/admin/articles/mine':'/admin/articles');router.refresh()}}/></section>:<ArticleDetailPage key={articleId} id={articleId}/>):<ArticlesPage key={articleSection} section={articleSection} initialMineView={articleInitialView} staffPermissions={staffPermissions} />) : tab === 'comments' ? (commentId ? <CommentDetailPage key={commentId} id={commentId} fromPending={commentStatus==='pending'} fromMine={commentMine} /> : <CommentsAdminPage key={commentStatus} initialStatus={commentStatus} initialMine={commentMine} ownOnly={!!staff && !staffPermissions.includes('comments:podcasts:moderate')} canOwn={!staff || staffPermissions.includes('podcasts:update')} />) : tab === 'notifications' ? (notificationId ? <NotificationDetailPage key={notificationId} id={notificationId} /> : <NotificationsPage />) : tab === 'podcasts' ? (podcastId ? (podcastEdit ? <PodcastEditPage key={podcastId} id={podcastId} /> : <PodcastDetailPage key={podcastId} id={podcastId} />) : <PodcastsPage key={podcastSection} section={podcastSection} staffPermissions={staffPermissions} />) : tab === 'users' ? (!canReadUsers ? <div className="administration-state">{fa?'مجوز مشاهده کاربران را نداری.':'You do not have permission to view users.'}</div> : userId ? <UserDetailPage key={userId} userId={userId} staff={staff} staffPermissions={staffPermissions} /> : <UsersPage staff={staff} staffPermissions={staffPermissions} searchRequest={searchRequest} onInitialSearch={syncInitialSearch} />) : tab === 'admins' && userId ? (staff ? <AdminRosterDetail key={userId} userId={userId} /> : <AdminDetailPage key={userId} userId={userId} />) : tab === 'audit' && userId ? <AuditDetailPage key={userId} id={userId} staff={staff} /> : <AdministrationPage key={tab} tab={tab} staff={staff} />}
    </div></div>
  </div></main>;
}
