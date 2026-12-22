'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { showToast } from '@/components/ui/toast/toast';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { ConfirmUserAction } from './ConfirmUserAction';
import { AccountRow } from './AccountRow';
import { accessGet, accessWrite, getAdminDetail, updateAdminPermissions, adminChangeError, type AdminDetail, type AdminListItem } from './access-api';
import './administration.css';

type Candidate = { userId:string; displayName:string };
type Audit = { id:string; actorId:string; targetId:string; action:string; reason:string|null; createdAt:string; changes:unknown };
type Result<T> = { data:T };
type Page<T> = { items:T[]; nextCursor:string|null };

export function AdministrationPage({ tab }: { tab:'admins'|'candidates'|'audit' }) {
  const router=useRouter(); const {language}=useLocale(); const fa=language==='fa';
  const [gate,setGate]=useState<'loading'|'ready'|'denied'|'error'>('loading');
  const [adminPages,setAdminPages]=useState<Page<AdminListItem>[]>([]); const [adminIndex,setAdminIndex]=useState(0);
  const [candidates,setCandidates]=useState<Candidate[]>([]); const [candidateAfter,setCandidateAfter]=useState<string|null>(null);
  const [audit,setAudit]=useState<Audit[]>([]); const [auditCursor,setAuditCursor]=useState<string|null>(null);
  const [confirmation,setConfirmation]=useState<{kind:'appoint';candidate:Candidate}|{kind:'remove';admin:AdminDetail}|null>(null);
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState('');
  const load=useCallback(async()=>{
    setGate('loading'); setMessage('');
    try {
      if(tab==='admins') { const admins=await accessGet<Result<Page<AdminListItem>>>('admins?limit=7'); setAdminPages([admins.data]); setAdminIndex(0); }
      else if(tab==='candidates') { const users=await accessGet<Result<Candidate[]>>('candidates?limit=20'); setCandidates(users.data); setCandidateAfter(users.data.length===20?users.data[19].userId:null); }
      else { const events=await accessGet<Result<Page<Audit>>>('audit?limit=20'); setAudit(events.data.items); setAuditCursor(events.data.nextCursor); }
      setGate('ready');
    } catch(error) { setGate(error instanceof AuthApiError && (error.status===401||error.status===403)?'denied':'error'); }
  },[tab]);
  useEffect(()=>{void Promise.resolve().then(load)},[load]);
  async function appoint(candidate:Candidate) {
    if(busy)return;setBusy(true);setMessage('');
    try { await accessWrite('admins','POST',{userId:candidate.userId}); showToast({fa:'کاربر با موفقیت به ادمین منصوب شد.',en:'User appointed as an administrator successfully.'},'success'); router.push('/admin/admins'); }
    catch(error) {setMessage(adminChangeError(error,fa));} finally {setBusy(false)}
  }
  async function prepareRemoval(id:string) {
    if(busy)return;setBusy(true);setMessage('');
    try {setConfirmation({kind:'remove',admin:await getAdminDetail(id)});}
    catch {setMessage(fa?'دریافت اطلاعات ادمین ممکن نشد؛ فهرست را تازه کن.':'Could not load administrator details; refresh the list.');}
    finally {setBusy(false)}
  }
  async function removeAdmin(admin:AdminDetail) {
    if(busy)return;setBusy(true);setMessage('');
    try {await updateAdminPermissions(admin,[], '');showToast({fa:'نقش ادمین با موفقیت حذف شد.',en:'Administrator role removed successfully.'},'success');await load();}
    catch(error) {setMessage(adminChangeError(error,fa));} finally {setBusy(false)}
  }
  async function nextAdmins() {
    const cursor=adminPages[adminIndex]?.nextCursor;if(busy||!cursor)return;
    if(adminPages[adminIndex+1]) {setAdminIndex(i=>i+1);return;}
    setBusy(true);setMessage('');
    try {const page=await accessGet<Result<Page<AdminListItem>>>(`admins?limit=7&after=${encodeURIComponent(cursor)}`);setAdminPages(old=>[...old,page.data]);setAdminIndex(i=>i+1);}
    catch {setMessage(fa?'دریافت اطلاعات ناموفق بود.':'Unable to load information.');} finally {setBusy(false)}
  }
  async function more(kind:'candidates'|'audit') {
    if(busy)return;setBusy(true);setMessage('');
    try {
      if(kind==='candidates'&&candidateAfter) {const r=await accessGet<Result<Candidate[]>>(`candidates?limit=20&after=${encodeURIComponent(candidateAfter)}`);setCandidates(old=>[...old,...r.data]);setCandidateAfter(r.data.length===20?r.data[19].userId:null);}
      if(kind==='audit'&&auditCursor) {const r=await accessGet<Result<Page<Audit>>>(`audit?limit=20&cursor=${encodeURIComponent(auditCursor)}`);setAudit(old=>[...old,...r.data.items]);setAuditCursor(r.data.nextCursor);}
    } catch {setMessage(fa?'دریافت اطلاعات ناموفق بود.':'Unable to load information.');} finally {setBusy(false)}
  }
  if(gate!=='ready') return <div className="administration-state" role="status">{gate==='loading'?(fa?'در حال بررسی دسترسی…':'Checking access…'):gate==='denied'?(fa?'این بخش فقط برای مالک سایت در دسترس است.':'This area is available only to the site owner.'):<>{fa?'بررسی دسترسی ممکن نشد.':'Could not check access.'} <button onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></>}</div>;
  const page=adminPages[adminIndex];
  return <div className="administration"><section className={`administration-card${tab==='admins'?' users-card':''}`}>
    {message && <p className="administration-message" role="alert">{message} <button type="button" onClick={()=>void load()}>{fa?'تازه‌سازی':'Refresh'}</button></p>}
    {tab==='admins' && <><header className="users-header"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="user" /></span><div><h1>{fa?'ادمین‌ها':'Administrators'}</h1><p>{fa?'برای مشاهده و ویرایش مجوزها، ادمین را انتخاب کن.':'Select an administrator to manage permissions.'}</p></div></header>
    {page?.items.length ? <div className="users-list admin-list">{page.items.map(a=><AccountRow key={a.userId} name={a.displayName} label={fa?`جزئیات ${a.displayName}`:`Details for ${a.displayName}`} href={`/admin/admins/${encodeURIComponent(a.userId)}`} subtitle={<span className="users-status is-active">{fa?`ادمین · ${new Intl.NumberFormat('fa-IR').format(a.permissionCount)} مجوز`:`Administrator · ${a.permissionCount} permissions`}</span>} actions={<button type="button" className="users-action users-action--delete" disabled={busy} aria-label={fa?`حذف نقش ادمین ${a.displayName}`:`Remove administrator role for ${a.displayName}`} onClick={()=>void prepareRemoval(a.userId)}>{fa?'حذف ادمین':'Remove admin'}</button>} />)}</div> : <div className="users-empty"><span aria-hidden="true"><DashboardIcon name="user" /></span><strong>{fa?'ادمینی وجود ندارد.':'No administrators found.'}</strong></div>}
    {page&&<CursorPagination index={adminIndex} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setAdminIndex(i=>i-1)} onNext={()=>void nextAdmins()} label={fa?'صفحه‌بندی ادمین‌ها':'Administrators pagination'} className="users-pagination" />}</>}
      {tab === 'candidates' && <><h2>{fa ? 'انتصاب ادمین' : 'Appoint administrator'}</h2><p className="administration-muted">{fa ? 'کاربران فعال و واجد شرایط برای انتصاب' : 'Active users eligible for appointment'}</p>{candidates.length ? candidates.map(c => <div className="administration-row" key={c.userId}><div><strong>{c.displayName}</strong><small dir="ltr">{c.userId}</small></div><button type="button" disabled={busy} onClick={() => setConfirmation({kind:'appoint',candidate:c})}>{fa ? 'انتصاب' : 'Appoint'}</button></div>) : <p className="administration-muted">{fa ? 'کاربر واجد شرایطی پیدا نشد.' : 'No eligible users found.'}</p>}{candidateAfter && <button className="administration-more" disabled={busy} onClick={() => void more('candidates')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      {tab === 'audit' && <><h2>{fa ? 'گزارش تغییر دسترسی' : 'Access audit'}</h2><p className="administration-muted">{fa ? 'تاریخچه انتصاب و تغییر مجوزها، فقط برای مالک' : 'Owner-only administrator access changes'}</p>{audit.length ? audit.map(a => <div className="administration-audit" key={a.id}><strong>{a.action === 'admin_appointed' ? (fa ? 'انتصاب ادمین' : 'Admin appointed') : a.action === 'admin_removed' ? (fa ? 'حذف نقش ادمین' : 'Admin removed') : (fa ? 'تغییر مجوزها' : 'Permissions changed')}</strong><small dir="ltr">{fa ? 'شناسه هدف: ' : 'Target: '}{a.targetId}</small><small dir="ltr">{fa ? 'شناسه انجام‌دهنده: ' : 'Actor: '}{a.actorId}</small><small>{new Date(a.createdAt).toLocaleString(fa ? 'fa-IR' : 'en-US', {timeZone:'Asia/Tehran'})} {fa ? '(تهران)' : '(Tehran)'}</small>{a.reason && <p>{a.reason}</p>}<details><summary>{fa ? 'جزئیات تغییرات' : 'Change details'}</summary><pre dir="ltr">{JSON.stringify(a.changes, null, 2)}</pre></details></div>) : <p className="administration-muted">{fa ? 'گزارشی وجود ندارد.' : 'No audit events.'}</p>}{auditCursor && <button className="administration-more" disabled={busy} onClick={() => void more('audit')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
  </section>
  {confirmation && <ConfirmUserAction key={`${confirmation.kind}:${confirmation.kind==='appoint'?confirmation.candidate.userId:confirmation.admin.userId}`} name={confirmation.kind==='appoint'?confirmation.candidate.displayName:confirmation.admin.displayName} message={confirmation.kind==='appoint'?(fa?'این کاربر به عنوان ادمین منصوب می‌شود.':'This user will be appointed as an administrator.'):(fa?'نقش و دسترسی‌های ادمین این کاربر حذف می‌شوند؛ حساب کاربری و نقش‌های دیگر او باقی می‌مانند.':'This removes the administrator role and permissions; the user account and other roles remain.')} onCancel={()=>setConfirmation(null)} onConfirm={()=>{const action=confirmation;setConfirmation(null);if(action.kind==='appoint')void appoint(action.candidate);else void removeAdmin(action.admin)}} />}
  </div>;
}
