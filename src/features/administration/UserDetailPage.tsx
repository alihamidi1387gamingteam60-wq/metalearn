'use client';
import Image from 'next/image';
import Link from 'next/link';
import { UserSessions } from './UserSessions';
import { useCallback, useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { formatWalletDate } from '@/features/wallet/utils/format-wallet-date';
import { useLocale } from '@/hooks/use-locale';
import { adminGet } from './admin-api';

type Contact = {type:string; value:string; verified:boolean; primary:boolean};
type Detail = { id:string; displayName:string; status:string; createdAt:string; avatarId:number|null; hasPhoto:boolean; isOwner:boolean; isAdmin:boolean; isTeacher:boolean; contacts?:Contact[] };
type Entry = { id:string; amount:number; balanceAfter:number; createdAt:string };
type WalletPage = { mode:'demo'; balance:number; entries:Entry[]; nextCursor:string|null };

export function UserDetailPage({ userId, staff=false, staffPermissions=[] }: { userId:string; staff?:boolean; staffPermissions?:string[] }) {
  const {language}=useLocale(); const fa=language==='fa';
  const [user,setUser]=useState<Detail|null>(null); const [userState,setUserState]=useState<'loading'|'ready'|'missing'|'error'>('loading');
  const [photoFailed,setPhotoFailed]=useState(false);
  const [staffContacts,setStaffContacts]=useState<Contact[]|null>(null); const [contactState,setContactState]=useState<'loading'|'ready'|'error'>('loading');
  const canContacts=!staff||staffPermissions.includes('users:contacts:read'); const canWallet=!staff||staffPermissions.includes('wallets:read');
  const [pages,setPages]=useState<WalletPage[]>([]); const [pageIndex,setPageIndex]=useState(0);
  const [walletState,setWalletState]=useState<'loading'|'ready'|'unavailable'|'error'>('loading'); const [busy,setBusy]=useState(false);
  const fetchUser=useCallback(async()=>{setUserState('loading');try {setUser(await adminGet<Detail>(`${staff?'staff/':''}users/${encodeURIComponent(userId)}`));setUserState('ready')} catch(e){setUserState(e instanceof AuthApiError && e.status===404?'missing':'error')}},[userId,staff]);
  const fetchWallet=useCallback(async()=>{setWalletState('loading');try{const page=await adminGet<WalletPage>(`${staff?'staff/':''}users/${encodeURIComponent(userId)}/wallet`);setPages([page]);setPageIndex(0);setWalletState('ready')}catch(e){setWalletState(e instanceof AuthApiError && e.status===503?'unavailable':'error')}},[userId,staff]);
  const fetchContacts=useCallback(async()=>{setContactState('loading');try{setStaffContacts(await adminGet<Contact[]>(`staff/users/${encodeURIComponent(userId)}/contacts`));setContactState('ready')}catch{setStaffContacts(null);setContactState('error')}},[userId]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active){void fetchUser();if(canWallet)void fetchWallet();if(staff&&canContacts)void fetchContacts()}});return()=>{active=false}},[fetchUser,fetchWallet,fetchContacts,canWallet,canContacts,staff]);
  async function next() { const page=pages[pageIndex];if(!page?.nextCursor||busy)return;if(pages[pageIndex+1]){setPageIndex(i=>i+1);return}setBusy(true);try{const nextPage=await adminGet<WalletPage>(`${staff?'staff/':''}users/${encodeURIComponent(userId)}/wallet?before=${encodeURIComponent(page.nextCursor)}`);setPages(old=>[...old,nextPage]);setPageIndex(i=>i+1)}catch{setWalletState('error')}finally{setBusy(false)} }
  const current=pages[pageIndex]; const fmt=(n:number)=>new Intl.NumberFormat(fa?'fa-IR':'en-US').format(n); const money=(n:number)=>`${fmt(n)} ${fa?'تومان':'toman'}`;
  const roles=user && [user.isOwner && (fa?'مالک':'Owner'),user.isAdmin && (fa?'ادمین':'Admin'),user.isTeacher && (fa?'مدرس':'Teacher')].filter(Boolean).join(' · ') || (fa?'کاربر عادی':'User');
  const status=user && ({active:fa?'فعال':'Active',pending:fa?'در انتظار تأیید':'Pending',suspended:fa?'غیرفعال':'Suspended',deleted:fa?'حذف‌شده':'Deleted'}[user.status] ?? user.status);
  const avatar=user?.hasPhoto&&!photoFailed?`/api/v1/admin/${staff?'staff/':''}users/${encodeURIComponent(userId)}/photo`:user?.avatarId && user.avatarId>=1 && user.avatarId<=8?`/avatars/avatar-${user.avatarId}.png`:null;
  return <div className="admin-user-detail">
    {userState !== 'ready' && <Link href="/admin/users" className="admin-detail-back">{fa?'بازگشت به کاربران':'Back to users'}</Link>}
    {userState==='loading' ? <section className="administration-state" role="status">{fa?'در حال دریافت اطلاعات کاربر…':'Loading user…'}</section> : userState!=='ready'||!user ? <section className="administration-state" role="alert"><p>{userState==='missing'?(fa?'کاربر پیدا نشد.':'User not found.'):(fa?'دریافت اطلاعات کاربر ممکن نشد.':'Could not load user details.')}</p>{userState==='error'&&<button onClick={()=>void fetchUser()}>{fa?'تلاش دوباره':'Retry'}</button>}</section> : <>
      <section className="administration-card admin-detail-profile admin-card-rings"><div className="admin-detail-profile-head"><div className="admin-detail-person"><span className="admin-detail-avatar">{avatar?<Image src={avatar} alt="" width={72} height={72} unoptimized onError={()=>setPhotoFailed(true)} />:<DashboardIcon name="user" />}</span><div><span className="admin-detail-eyebrow">{fa?'پروفایل کاربر':'USER PROFILE'}</span><h1 dir="auto">{user.displayName}</h1><span className="admin-detail-roles">{roles}</span></div></div><Link href="/admin/users" className="admin-detail-back">{fa?'بازگشت به کاربران':'Back to users'}</Link></div><div className="admin-detail-meta">
        <div className="admin-detail-field"><span>{fa?'شناسه کاربر':'User ID'}</span><strong dir="ltr">{user.id}</strong></div>
        <div className="admin-detail-field"><span>{fa?'وضعیت حساب':'Account status'}</span><strong>{status}</strong></div>
        <div className="admin-detail-field"><span>{fa?'تاریخ عضویت':'Joined'}</span><strong><time dateTime={user.createdAt} title={fa ? 'زمان ثبت‌شده در پایگاه داده' : 'Database recorded time'}>{formatStoredDateTime(user.createdAt,language)}</time></strong></div>
        {staff && canContacts && contactState!=='ready' && <div className="admin-detail-field" role={contactState==='loading'?'status':'alert'}><span>{fa?'اطلاعات تماس':'Contact information'}</span>{contactState==='loading'?(fa?'در حال دریافت…':'Loading…'):<button onClick={()=>void fetchContacts()}>{fa?'دریافت ناموفق بود؛ تلاش دوباره':'Could not load; retry'}</button>}</div>}
        {canContacts && (!staff || contactState==='ready') && (['email','phone'] as const).map(type=>{
          const contacts=(staff ? staffContacts ?? [] : user.contacts ?? []).filter(c=>c.type===type);
          const verified=contacts.filter(c=>c.verified);
          const unverified=contacts.filter(c=>!c.verified);
          return <div className="admin-detail-field admin-detail-contact" key={type}>
            <span>{type==='email'?(fa?'ایمیل':'Email'):(fa?'موبایل':'Phone')}</span>
            {verified.length ? verified.map((c,i)=><div className="admin-contact-item" key={`verified-${i}`}><strong dir="auto">{c.value}</strong><small className="admin-contact-verified">{fa?'تأیید شده':'Verified'}</small></div>) : <strong className="admin-contact-missing">{type==='email'?(fa?'ایمیل تأییدشده ندارد':'No verified email'):(fa?'موبایل تأییدشده ندارد':'No verified phone')}</strong>}
            {unverified.map((c,i)=><div className="admin-contact-item" key={`unverified-${i}`}><strong dir="auto">{c.value}</strong><small>{fa?'تأیید نشده':'Unverified'}</small></div>)}
          </div>;
        })}
      </div></section>
      {(!staff || staffPermissions.includes('users:sessions:revoke')) && <UserSessions userId={userId} userName={user.displayName} staff={staff} />}
      {!staff && <section className="administration-card admin-detail-section"><div className="admin-detail-heading"><span><DashboardIcon name="book" /></span><div><h2>{fa?'دوره‌های کاربر':'Courses'}</h2><p>{fa?'دوره‌های ثبت‌نام‌شده و خریداری‌شده':'Enrolled and purchased courses'}</p></div></div><p className="admin-detail-empty">{fa?'بخش دوره‌ها هنوز پیاده‌سازی نشده است.':'Courses are not implemented yet.'}</p></section>}
      {!staff && <section className="administration-card admin-detail-section"><div className="admin-detail-heading"><span><DashboardIcon name="orders" /></span><div><h2>{fa?'سفارش‌های کاربر':'Orders'}</h2><p>{fa?'تاریخچه سفارش‌های این حساب':'This account’s order history'}</p></div></div><p className="admin-detail-empty">{fa?'بخش سفارش‌ها هنوز پیاده‌سازی نشده است.':'Orders are not implemented yet.'}</p></section>}
      {canWallet && <section className="administration-card admin-detail-section"><div className="admin-wallet-heading"><div className="admin-detail-heading"><span><DashboardIcon name="wallet" /></span><div><h2>{fa?'شارژهای کیف پول':'Wallet top-ups'}</h2><p>{fa?'تاریخچه شارژهای ثبت‌شده؛ پرداخت واقعی نیست':'Recorded credits; not real payments'}</p></div></div>{walletState==='ready' && pages.length>0 && <div className="admin-wallet-balance"><span>{fa?'موجودی فعلی کاربر':'User balance'}</span><strong dir="auto">{money(pages[pages.length-1].balance)}</strong></div>}</div>
        {walletState==='loading'?<p className="admin-detail-empty" role="status">{fa?'در حال دریافت گردش…':'Loading activity…'}</p>:walletState==='unavailable'?<p className="admin-detail-empty">{fa?'دسترسی به گردش کیف پول در این محیط فراهم نیست.':'Wallet history is unavailable in this environment.'}</p>:walletState==='error'?<div className="admin-detail-empty" role="alert">{fa?'دریافت گردش ممکن نشد.':'Could not load activity.'} <button className="administration-more" onClick={()=>void fetchWallet()}>{fa?'تلاش دوباره':'Retry'}</button></div>:current?.entries.length?<><ul className="admin-detail-transactions">{current.entries.map(entry=><li key={entry.id}><span className="admin-detail-transaction-icon"><DashboardIcon name="plus" /></span><div><strong>{fa?'شارژ کیف پول':'Wallet credit'}</strong><time dateTime={entry.createdAt}>{formatWalletDate(entry.createdAt,language)}</time></div><div className="admin-detail-amount"><strong dir="auto">+ {money(entry.amount)}</strong><small>{fa?'موجودی پس از شارژ:':'Balance after:'} {money(entry.balanceAfter)}</small></div></li>)}</ul><CursorPagination index={pageIndex} hasNext={!!current.nextCursor} busy={busy} onPrevious={()=>setPageIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی شارژهای کیف پول':'Wallet activity pagination'} className="users-pagination" /></>:<p className="admin-detail-empty">{fa?'هنوز شارژی ثبت نشده است.':'No top-ups recorded yet.'}</p>}
      </section>}
    </>}
  </div>;
}
