'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { adminGet } from './admin-api';

type StaffUser = { id:string; displayName:string; status:string; createdAt:string; isTeacher:boolean };
export function StaffUserDetailPage({userId}:{userId:string}) {
  const {language}=useLocale(),fa=language==='fa';
  const [user,setUser]=useState<StaffUser|null>(null),[state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;adminGet<StaffUser>(`staff/users/${encodeURIComponent(userId)}`).then(value=>{if(active){setUser(value);setState('ready')}}).catch(error=>{if(active)setState(error instanceof AuthApiError&&error.status===404?'missing':'error')});return()=>{active=false}},[userId,retry]);
  if(state!=='ready'||!user) return <div className="admin-user-detail"><Link href="/admin/users" className="admin-detail-back">{fa?'بازگشت به کاربران':'Back to users'}</Link><section className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت اطلاعات کاربر…':'Loading user…'):state==='missing'?(fa?'کاربر پیدا نشد.':'User not found.'):<>{fa?'دریافت اطلاعات کاربر ممکن نشد.':'Could not load user details.'} <button onClick={()=>{setState('loading');setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Retry'}</button></>}</section></div>;
  const status=({active:fa?'فعال':'Active',pending:fa?'در انتظار تأیید':'Pending',suspended:fa?'غیرفعال':'Suspended',deleted:fa?'حذف‌شده':'Deleted'} as Record<string,string>)[user.status] ?? user.status;
  return <div className="admin-user-detail"><section className="administration-card admin-detail-profile admin-card-rings"><div className="admin-detail-profile-head"><div className="admin-detail-person"><span className="admin-detail-avatar"><DashboardIcon name="user" /></span><div><span className="admin-detail-eyebrow">{fa?'پروفایل کاربر':'USER PROFILE'}</span><h1 dir="auto">{user.displayName}</h1><span className="admin-detail-roles">{user.isTeacher?(fa?'مدرس':'Teacher'):(fa?'کاربر عادی':'User')}</span></div></div><Link href="/admin/users" className="admin-detail-back">{fa?'بازگشت به کاربران':'Back to users'}</Link></div><div className="admin-detail-meta"><div className="admin-detail-field"><span>{fa?'شناسه کاربر':'User ID'}</span><strong dir="ltr">{user.id}</strong></div><div className="admin-detail-field"><span>{fa?'وضعیت حساب':'Account status'}</span><strong>{status}</strong></div><div className="admin-detail-field"><span>{fa?'تاریخ عضویت':'Joined'}</span><strong><time dateTime={user.createdAt}>{formatStoredDateTime(user.createdAt,language)}</time></strong></div></div></section></div>;
}
