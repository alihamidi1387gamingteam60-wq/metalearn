'use client';
import { showToast } from '@/components/ui/toast/toast';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { ConfirmUserAction } from './ConfirmUserAction';
import { AccountRow } from './AccountRow';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { accessGet, accessWrite } from './access-api';
import './administration.css';

type Admin = { userId: string; displayName: string; version: string; permissions: string[]; appointedAt?: string | null };
type Candidate = { userId: string; displayName: string };
type Audit = { id: string; actorId: string; targetId: string; action: string; reason: string | null; createdAt: string; changes: unknown };
type Catalog = { permissions: string[]; defaults: string[] };
type Result<T> = { data: T };
type Page<T> = { items: T[]; nextCursor: string | null };
const groups: Record<string, string> = { users:'کاربران', teachers:'مدرسان', courses:'دوره‌ها', articles:'مقالات', podcasts:'پادکست‌ها', website:'وب‌سایت', media:'رسانه', tickets:'تیکت‌ها', roadmaps:'نقشه راه', reports:'گزارش‌ها', orders:'سفارش‌ها', payments:'پرداخت‌ها', wallets:'کیف پول', notifications:'اعلان‌ها', 'teacher-content':'محتوای مدرس' };
const labels: Record<string, string> = { read:'مشاهده', update:'ویرایش', suspend:'تعلیق و فعال‌سازی', revoke:'لغو نشست‌ها', delete:'حذف', review:'بررسی', approve:'تأیید', manage:'مدیریت', reply:'پاسخ', send:'ارسال', delegate:'واگذاری', contacts:'اطلاعات تماس', sessions:'نشست‌ها' };
function labelPermission(value: string) { const [group, ...parts] = value.split(':'); return `${groups[group] ?? group} — ${parts.map(p => labels[p] ?? p).join(' / ')}`; }

export function AdministrationPage({ tab }: { tab: 'admins' | 'candidates' | 'audit' }) {
  const router = useRouter();
  const { language } = useLocale(); const fa = language === 'fa';
  const [gate, setGate] = useState<'loading' | 'ready' | 'denied' | 'error'>('loading');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [adminPages, setAdminPages] = useState<Page<Admin>[]>([]); const [adminIndex, setAdminIndex] = useState(0);
  const [candidates, setCandidates] = useState<Candidate[]>([]); const [candidateAfter, setCandidateAfter] = useState<string | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]); const [auditCursor, setAuditCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<Admin | null>(null); const [draft, setDraft] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<{kind:'appoint'; candidate:Candidate}|{kind:'remove'; admin:Admin}|null>(null);
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setGate('loading'); setMessage('');
    try {
      // Each protected tab loads only the data it needs.
      if (tab === 'admins') {
        const [catalogResult, adminsResult] = await Promise.all([accessGet<Result<Catalog>>('catalog'), accessGet<Result<Page<Admin>>>('admins?limit=7')]);
        setCatalog(catalogResult.data); setAdminPages([adminsResult.data]); setAdminIndex(0);
      } else if (tab === 'candidates') {
        const users = await accessGet<Result<Candidate[]>>('candidates?limit=20');
        setCandidates(users.data); setCandidateAfter(users.data.length === 20 ? users.data[19].userId : null);
      } else {
        const events = await accessGet<Result<Page<Audit>>>('audit?limit=20');
        setAudit(events.data.items); setAuditCursor(events.data.nextCursor);
      }
      setGate('ready');
    } catch (error) { setGate(error instanceof AuthApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error'); }
  }, [tab]);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  async function appoint(candidate: Candidate) {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await accessWrite('admins', 'POST', { userId: candidate.userId }); showToast({fa:'کاربر با موفقیت به ادمین منصوب شد.',en:'User appointed as an administrator successfully.'}, 'success'); await load(); router.push('/admin/admins'); }
    catch { setMessage(fa ? 'ثبت انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش مجدد فهرست را تازه کن.' : 'Request failed or result is unknown; refresh before retrying.'); }
    finally { setBusy(false); }
  }
  const permissionsChanged = !!selected && (draft.length !== selected.permissions.length || draft.some(permission => !selected.permissions.includes(permission)));
  async function updatePermissions(admin: Admin, permissions: string[], changeReason: string) {
    if (busy) return;
    const remove = permissions.length === 0;
    setBusy(true); setMessage('');
    try {
      await accessWrite(`admins/${encodeURIComponent(admin.userId)}/permissions`, 'PUT', { version: admin.version, permissions, confirmRemoval: remove, reason: changeReason });
      setSelected(null); setReason('');
      showToast(remove ? {fa:'نقش ادمین با موفقیت حذف شد.',en:'Administrator role removed successfully.'} : {fa:'تغییرات مجوزها با موفقیت ذخیره شد.',en:'Permission changes saved successfully.'}, 'success');
      await load();
    } catch (error) { setMessage(error instanceof AuthApiError && error.status === 409 ? (fa ? 'اطلاعات تغییر کرده؛ فهرست را تازه و دوباره بررسی کن.' : 'Data changed; refresh and review again.') : (fa ? 'ثبت انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش مجدد فهرست را تازه کن.' : 'Request failed or result is unknown; refresh before retrying.')); }
    finally { setBusy(false); }
  }
  function save() {
    if (!selected || busy || !permissionsChanged) return;
    if (draft.length === 0) { setConfirmation({kind:'remove',admin:selected}); return; }
    void updatePermissions(selected, draft, reason);
  }
  async function nextAdmins() {
    const cursor = adminPages[adminIndex]?.nextCursor;
    if (busy || !cursor) return;
    if (adminPages[adminIndex + 1]) { setAdminIndex(i => i + 1); return; }
    setBusy(true); setMessage('');
    try { const page = await accessGet<Result<Page<Admin>>>(`admins?limit=7&after=${encodeURIComponent(cursor)}`); setAdminPages(old => [...old, page.data]); setAdminIndex(i => i + 1); }
    catch { setMessage(fa ? 'دریافت اطلاعات ناموفق بود.' : 'Unable to load information.'); }
    finally { setBusy(false); }
  }
  async function more(kind: 'candidates'|'audit') {
    if (busy) return; setBusy(true); setMessage('');
    try {
      if (kind === 'candidates' && candidateAfter) { const r = await accessGet<Result<Candidate[]>>(`candidates?limit=20&after=${encodeURIComponent(candidateAfter)}`); setCandidates(old => [...old, ...r.data]); setCandidateAfter(r.data.length === 20 ? r.data[19].userId : null); }
      if (kind === 'audit' && auditCursor) { const r = await accessGet<Result<Page<Audit>>>(`audit?limit=20&cursor=${encodeURIComponent(auditCursor)}`); setAudit(old => [...old, ...r.data.items]); setAuditCursor(r.data.nextCursor); }
    } catch { setMessage(fa ? 'دریافت اطلاعات ناموفق بود.' : 'Unable to load information.'); }
    finally { setBusy(false); }
  }
  if (gate !== 'ready') return <div className="administration-state" role="status">{gate === 'loading' ? (fa ? 'در حال بررسی دسترسی…' : 'Checking access…') : gate === 'denied' ? (fa ? 'این بخش فقط برای مالک سایت در دسترس است.' : 'This area is available only to the site owner.') : <>{fa ? 'بررسی دسترسی ممکن نشد.' : 'Could not check access.'} <button onClick={() => void load()}>{fa ? 'تلاش دوباره' : 'Retry'}</button></>}</div>;
  return <div className="administration">
    <section className={`administration-card${tab === 'admins' && !selected ? ' users-card' : ''}`}>
      {message && <p className="administration-message" role="status">{message} <button type="button" onClick={() => { setSelected(null); void load(); }}>{fa ? 'تازه‌سازی' : 'Refresh'}</button></p>}
      {selected ? <><div className="admin-permission-head"><h2 className="admin-permission-badge"><span dir="auto">{selected.displayName}</span><span aria-hidden="true">-</span><span>{fa ? 'تاریخ انتصاب: ' : 'Appointed: '}{selected.appointedAt ? <time dateTime={selected.appointedAt} title={fa ? 'زمان ثبت‌شده در پایگاه داده' : 'Database recorded time'}>{formatStoredDateTime(selected.appointedAt,language)}</time> : (fa ? 'زمان نامشخص' : 'Time unavailable')}</span></h2><button type="button" className="admin-detail-back" onClick={() => { setSelected(null); setReason(''); }}>{fa ? 'بازگشت به ادمین‌ها' : 'Back to admins'}</button></div><p className="administration-muted">{fa ? 'مجوزها را انتخاب و سپس ذخیره کن. مجوزهای حوزه‌های در حال توسعه، تا تکمیل آن حوزه عملیاتی نیستند.' : 'Select permissions and save. Permissions for unfinished domains are not yet operational.'}</p><div className="administration-permissions">{catalog?.permissions.map(p => <label key={p}><input type="checkbox" checked={draft.includes(p)} disabled={busy} onChange={e => setDraft(old => e.target.checked ? [...old,p] : old.filter(x => x !== p))} /><span>{fa ? labelPermission(p) : p}</span></label>)}</div><label className="administration-reason">{fa ? 'دلیل تغییر (اختیاری)' : 'Reason (optional)'}<textarea maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button className="administration-primary" type="button" disabled={busy || !permissionsChanged} onClick={() => void save()}>{fa ? 'ذخیره تغییرات' : 'Save changes'}</button></> : <>
      {tab === 'admins' && <><header className="users-header"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="user" /></span><div><h1>{fa ? 'ادمین‌ها' : 'Administrators'}</h1><p>{fa ? 'برای مشاهده و ویرایش مجوزها، ادمین را انتخاب کن.' : 'Select an administrator to manage permissions.'}</p></div></header>{adminPages[adminIndex]?.items.length ? <div className="users-list">{adminPages[adminIndex].items.map(a => <AccountRow key={a.userId} name={a.displayName} label={fa ? `جزئیات ${a.displayName}` : `Details for ${a.displayName}`} onSelect={() => {setSelected(a); setDraft([...a.permissions]); setReason(''); setMessage('');}} subtitle={<span className="users-status is-active">{fa ? `ادمین · ${new Intl.NumberFormat('fa-IR').format(a.permissions.length)} مجوز` : `Administrator · ${a.permissions.length} permissions`}</span>} actionsFirst actions={<button type="button" className="users-action users-action--delete" disabled={busy} aria-label={fa ? `حذف نقش ادمین ${a.displayName}` : `Remove administrator role for ${a.displayName}`} onClick={() => setConfirmation({kind:'remove',admin:a})}>{fa ? 'حذف ادمین' : 'Remove admin'}</button>} />)}</div> : <div className="users-empty"><span aria-hidden="true"><DashboardIcon name="user" /></span><strong>{fa ? 'ادمینی وجود ندارد.' : 'No administrators found.'}</strong></div>}{adminPages[adminIndex] && <CursorPagination index={adminIndex} hasNext={!!adminPages[adminIndex].nextCursor} busy={busy} onPrevious={() => setAdminIndex(i => i - 1)} onNext={() => void nextAdmins()} label={fa ? 'صفحه‌بندی ادمین‌ها' : 'Administrators pagination'} className="users-pagination" />}</>}
      {tab === 'candidates' && <><h2>{fa ? 'انتصاب ادمین' : 'Appoint administrator'}</h2><p className="administration-muted">{fa ? 'کاربران فعال و واجد شرایط برای انتصاب' : 'Active users eligible for appointment'}</p>{candidates.length ? candidates.map(c => <div className="administration-row" key={c.userId}><div><strong>{c.displayName}</strong><small dir="ltr">{c.userId}</small></div><button type="button" disabled={busy} onClick={() => setConfirmation({kind:'appoint',candidate:c})}>{fa ? 'انتصاب' : 'Appoint'}</button></div>) : <p className="administration-muted">{fa ? 'کاربر واجد شرایطی پیدا نشد.' : 'No eligible users found.'}</p>}{candidateAfter && <button className="administration-more" disabled={busy} onClick={() => void more('candidates')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      {tab === 'audit' && <><h2>{fa ? 'گزارش تغییر دسترسی' : 'Access audit'}</h2><p className="administration-muted">{fa ? 'تاریخچه انتصاب و تغییر مجوزها، فقط برای مالک' : 'Owner-only administrator access changes'}</p>{audit.length ? audit.map(a => <div className="administration-audit" key={a.id}><strong>{a.action === 'admin_appointed' ? (fa ? 'انتصاب ادمین' : 'Admin appointed') : a.action === 'admin_removed' ? (fa ? 'حذف نقش ادمین' : 'Admin removed') : (fa ? 'تغییر مجوزها' : 'Permissions changed')}</strong><small dir="ltr">{fa ? 'شناسه هدف: ' : 'Target: '}{a.targetId}</small><small dir="ltr">{fa ? 'شناسه انجام‌دهنده: ' : 'Actor: '}{a.actorId}</small><small>{new Date(a.createdAt).toLocaleString(fa ? 'fa-IR' : 'en-US', {timeZone:'Asia/Tehran'})} {fa ? '(تهران)' : '(Tehran)'}</small>{a.reason && <p>{a.reason}</p>}<details><summary>{fa ? 'جزئیات تغییرات' : 'Change details'}</summary><pre dir="ltr">{JSON.stringify(a.changes, null, 2)}</pre></details></div>) : <p className="administration-muted">{fa ? 'گزارشی وجود ندارد.' : 'No audit events.'}</p>}{auditCursor && <button className="administration-more" disabled={busy} onClick={() => void more('audit')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      </>}
    </section>
    {confirmation && <ConfirmUserAction key={`${confirmation.kind}:${confirmation.kind==='appoint'?confirmation.candidate.userId:confirmation.admin.userId}`} name={confirmation.kind==='appoint'?confirmation.candidate.displayName:confirmation.admin.displayName} message={confirmation.kind==='appoint'?(fa?'این کاربر به عنوان ادمین منصوب می‌شود.':'This user will be appointed as an administrator.'):(fa?'نقش و دسترسی‌های ادمین این کاربر حذف می‌شوند؛ حساب کاربری و نقش‌های دیگر او باقی می‌مانند.':'This removes the administrator role and permissions; the user account and other roles remain.')} onCancel={()=>setConfirmation(null)} onConfirm={()=>{const action=confirmation;setConfirmation(null);if(action.kind==='appoint')void appoint(action.candidate);else void updatePermissions(action.admin, [], selected ? reason : '')}} />}
  </div>;
}
