'use client';
import { useCallback, useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { showToast } from '@/components/ui/toast/toast';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { deviceName, formattedDate } from '@/features/dashboard/session-display';
import { adminDelete, adminGet } from './admin-api';
import { ConfirmUserAction } from './ConfirmUserAction';

type Session = {id:string;userAgent:string|null;lastRefreshAt:string;current:boolean};
type Page = {items:Session[];nextCursor:string|null};
export function UserSessions({userId,userName,staff}:{userId:string;userName:string;staff:boolean}) {
  const {language}=useLocale(),fa=language==='fa';
  const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState<string|null>(null);
  const base=`${staff?'staff/':''}users/${encodeURIComponent(userId)}/sessions`;
  const load=useCallback(async()=>{try{const result=await adminGet<Page>(base);setPages([result]);setIndex(0);setState('ready')}catch{setPages([]);setState('error')}},[base]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}setBusy(true);try{const page=await adminGet<Page>(`${base}?after=${encodeURIComponent(cursor)}`);setPages(old=>[...old,page]);setIndex(old=>old+1)}catch(error){if(error instanceof AuthApiError && (error.status===401||error.status===403||error.status===404)){setPages([]);setState('error')}else showToast({fa:'دریافت صفحه نشست‌ها ممکن نشد.',en:'Could not load sessions.'},'error')}finally{setBusy(false)}}
  async function revoke(sessionId:string){if(busy)return;setConfirm(null);setBusy(true);try{await adminDelete(`${base}/${encodeURIComponent(sessionId)}`,{confirmName:userName});showToast({fa:'نشست کاربر با موفقیت بسته شد.',en:'User session signed out successfully.'},'success');await load()}catch(error){if(error instanceof AuthApiError && (error.status===401||error.status===403||error.status===404)){setPages([]);setState('error')}showToast({fa:'بستن نشست انجام نشد؛ اطلاعات را تازه‌سازی کن.',en:'Could not sign out the session. Refresh and try again.'},'error')}finally{setBusy(false)}}
  const page=pages[index];
  return <section className="administration-card admin-detail-section admin-user-sessions"><div className="admin-detail-heading"><span><DashboardIcon name="shield" /></span><div><h2>{fa?'نشست‌های فعال کاربر':'Active user sessions'}</h2><p>{fa?'با بستن هر نشست، کاربر از آن دستگاه خارج می‌شود.':'Signing out a session disconnects that device.'}</p></div></div>
    {state==='loading'?<p className="admin-detail-empty" role="status">{fa?'در حال دریافت نشست‌ها…':'Loading sessions…'}</p>:state==='error'?<div className="admin-detail-empty" role="alert">{fa?'دریافت نشست‌ها ممکن نشد.':'Could not load sessions.'} <button className="administration-more" onClick={()=>{setState('loading');void load()}}>{fa?'تلاش دوباره':'Retry'}</button></div>:page?.items.length?<><ul className="admin-detail-transactions admin-session-list">{page.items.map(session=><li key={session.id}><span className="admin-detail-transaction-icon"><DashboardIcon name="shield" /></span><div className="admin-session-info"><strong dir="auto">{deviceName(session.userAgent,fa)}</strong><small>{fa?'آخرین نوسازی نشست: ':'Last session refresh: '}{formattedDate(session.lastRefreshAt,language)}</small>{session.current&&<small>{fa?'نشست فعلی شما':'Your current session'}</small>}</div>{!session.current&&<button className="users-action users-action--delete" type="button" disabled={busy} onClick={()=>setConfirm(session.id)}>{fa?'بستن نشست':'Sign out session'}</button>}</li>)}</ul><CursorPagination index={index} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی نشست‌ها':'Sessions pagination'} className="users-pagination" /></>:<p className="admin-detail-empty">{fa?'نشست فعالی وجود ندارد.':'No active sessions.'}</p>}
    {confirm&&<ConfirmUserAction name={userName} message={fa?'این نشست بسته می‌شود و کاربر از دستگاه مربوط خارج خواهد شد.':'This signs the user out of the selected session.'} onCancel={()=>setConfirm(null)} onConfirm={()=>void revoke(confirm)} />}
  </section>;
}
