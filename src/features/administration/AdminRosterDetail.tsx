'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { accessGet } from './access-api';

type AdminRosterItem = {userId:string; displayName:string; appointedAt:string};
/** Minimal, read-only projection. Permission editing remains owner-only. */
export function AdminRosterDetail({userId}:{userId:string}) {
  const {language}=useLocale(), fa=language==='fa';
  const [item,setItem]=useState<AdminRosterItem|null>(null);
  const [state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;accessGet<{data:AdminRosterItem}>(`staff/admins/${encodeURIComponent(userId)}`).then(result=>{if(active){setItem(result.data);setState('ready')}}).catch(error=>{if(active)setState(error instanceof AuthApiError&&error.status===404?'missing':'error')});return()=>{active=false}},[userId,retry]);
  return <div className="administration"><section className="administration-card admin-card-rings">
    <div className="admin-permission-head"><h2>{fa?'جزئیات ادمین':'Administrator details'}</h2><Link href="/admin/admins" className="admin-detail-back">{fa?'بازگشت به ادمین‌ها':'Back to admins'}</Link></div>
    {state==='ready' && item ? <div className="admin-detail-meta"><div className="admin-detail-field"><span>{fa?'نام':'Name'}</span><strong dir="auto">{item.displayName}</strong></div><div className="admin-detail-field"><span>{fa?'تاریخ انتصاب':'Appointed'}</span><strong><time dateTime={item.appointedAt}>{formatStoredDateTime(item.appointedAt,language)}</time></strong></div></div> : <div className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت…':'Loading…'):state==='missing'?(fa?'ادمین پیدا نشد.':'Administrator not found.'):<>{fa?'دریافت اطلاعات ممکن نشد.':'Could not load details.'} <button onClick={()=>{setState('loading');setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Retry'}</button></>}</div>}
  </section></div>;
}
