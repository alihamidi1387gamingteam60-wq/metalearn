'use client';

import { useCallback, useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { accessGet, accessWrite } from './access-api';
import './administration.css';

type Admin = { userId: string; displayName: string; version: string; permissions: string[] };
type Candidate = { userId: string; displayName: string };
type Audit = { id: string; actorId: string; targetId: string; action: string; reason: string | null; createdAt: string; changes: unknown };
type Catalog = { permissions: string[]; defaults: string[] };
type Result<T> = { data: T };
type Page<T> = { items: T[]; nextCursor: string | null };
const groups: Record<string, string> = { users:'کاربران', teachers:'مدرسان', courses:'دوره‌ها', articles:'مقالات', podcasts:'پادکست‌ها', website:'وب‌سایت', media:'رسانه', tickets:'تیکت‌ها', roadmaps:'نقشه راه', reports:'گزارش‌ها', orders:'سفارش‌ها', payments:'پرداخت‌ها', wallets:'کیف پول', notifications:'اعلان‌ها', 'teacher-content':'محتوای مدرس' };
const labels: Record<string, string> = { read:'مشاهده', update:'ویرایش', suspend:'تعلیق و فعال‌سازی', revoke:'لغو نشست‌ها', delete:'حذف', review:'بررسی', approve:'تأیید', manage:'مدیریت', reply:'پاسخ', send:'ارسال', delegate:'واگذاری', contacts:'اطلاعات تماس', sessions:'نشست‌ها' };
function labelPermission(value: string) { const [group, ...parts] = value.split(':'); return `${groups[group] ?? group} — ${parts.map(p => labels[p] ?? p).join(' / ')}`; }

export function AdministrationPage() {
  const { language } = useLocale(); const fa = language === 'fa';
  const [gate, setGate] = useState<'loading' | 'ready' | 'denied' | 'error'>('loading');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [admins, setAdmins] = useState<Admin[]>([]); const [adminCursor, setAdminCursor] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]); const [candidateAfter, setCandidateAfter] = useState<string | null>(null);
  const [audit, setAudit] = useState<Audit[]>([]); const [auditCursor, setAuditCursor] = useState<string | null>(null);
  const [tab, setTab] = useState<'admins'|'candidates'|'audit'>('admins');
  const [selected, setSelected] = useState<Admin | null>(null); const [draft, setDraft] = useState<string[]>([]);
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setGate('loading'); setMessage('');
    try {
      // catalog and every management API are protected by requireOwner on the server.
      const [c, a, users, events] = await Promise.all([accessGet<Result<Catalog>>('catalog'), accessGet<Result<Page<Admin>>>('admins?limit=20'), accessGet<Result<Candidate[]>>('candidates?limit=20'), accessGet<Result<Page<Audit>>>('audit?limit=20')]);
      setCatalog(c.data); setAdmins(a.data.items); setAdminCursor(a.data.nextCursor); setCandidates(users.data); setCandidateAfter(users.data.length === 20 ? users.data[19].userId : null); setAudit(events.data.items); setAuditCursor(events.data.nextCursor); setGate('ready');
    } catch (error) { setGate(error instanceof AuthApiError && (error.status === 401 || error.status === 403) ? 'denied' : 'error'); }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  async function appoint(candidate: Candidate) {
    if (busy || !window.confirm(fa ? `آیا ${candidate.displayName} به عنوان ادمین منصوب شود؟` : `Appoint ${candidate.displayName} as admin?`)) return;
    setBusy(true); setMessage('');
    try { await accessWrite('admins', 'POST', { userId: candidate.userId }); await load(); setTab('admins'); setMessage(fa ? 'ادمین منصوب شد.' : 'Admin appointed.'); }
    catch { setMessage(fa ? 'ثبت انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش مجدد فهرست را تازه کن.' : 'Request failed or result is unknown; refresh before retrying.'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!selected || busy) return;
    const remove = draft.length === 0;
    if (remove && !window.confirm(fa ? 'با حذف آخرین مجوز، نقش ادمین این کاربر حذف می‌شود. مطمئن هستید؟' : 'Removing the last permission removes this admin role. Continue?')) return;
    setBusy(true); setMessage('');
    try { await accessWrite(`admins/${encodeURIComponent(selected.userId)}/permissions`, 'PUT', { version: selected.version, permissions: draft, confirmRemoval: remove, reason }); setSelected(null); setReason(''); await load(); setMessage(fa ? 'تغییرات ثبت شد.' : 'Changes saved.'); }
    catch (error) { setMessage(error instanceof AuthApiError && error.status === 409 ? (fa ? 'اطلاعات تغییر کرده؛ فهرست را تازه و دوباره بررسی کن.' : 'Data changed; refresh and review again.') : (fa ? 'ثبت انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش مجدد فهرست را تازه کن.' : 'Request failed or result is unknown; refresh before retrying.')); }
    finally { setBusy(false); }
  }
  async function more(kind: 'admins'|'candidates'|'audit') {
    if (busy) return; setBusy(true); setMessage('');
    try {
      if (kind === 'admins' && adminCursor) { const r = await accessGet<Result<Page<Admin>>>(`admins?limit=20&after=${encodeURIComponent(adminCursor)}`); setAdmins(old => [...old, ...r.data.items]); setAdminCursor(r.data.nextCursor); }
      if (kind === 'candidates' && candidateAfter) { const r = await accessGet<Result<Candidate[]>>(`candidates?limit=20&after=${encodeURIComponent(candidateAfter)}`); setCandidates(old => [...old, ...r.data]); setCandidateAfter(r.data.length === 20 ? r.data[19].userId : null); }
      if (kind === 'audit' && auditCursor) { const r = await accessGet<Result<Page<Audit>>>(`audit?limit=20&cursor=${encodeURIComponent(auditCursor)}`); setAudit(old => [...old, ...r.data.items]); setAuditCursor(r.data.nextCursor); }
    } catch { setMessage(fa ? 'دریافت اطلاعات ناموفق بود.' : 'Unable to load information.'); }
    finally { setBusy(false); }
  }
  if (gate !== 'ready') return <div className="administration-state" role="status">{gate === 'loading' ? (fa ? 'در حال بررسی دسترسی…' : 'Checking access…') : gate === 'denied' ? (fa ? 'این بخش فقط برای مالک سایت در دسترس است.' : 'This area is available only to the site owner.') : <>{fa ? 'بررسی دسترسی ممکن نشد.' : 'Could not check access.'} <button onClick={() => void load()}>{fa ? 'تلاش دوباره' : 'Retry'}</button></>}</div>;
  return <div className="administration">
    <header><span className="administration-kicker">{fa ? 'مدیریت سایت' : 'SITE MANAGEMENT'}</span><h1>{fa ? 'پنل مدیریت' : 'Administration'}</h1><p>{fa ? 'مدیریت ادمین‌ها و دسترسی‌های سایت' : 'Manage administrators and access'}</p></header>
    <div className="administration-layout"><nav className="administration-nav" aria-label={fa ? 'بخش‌های مدیریت' : 'Administration sections'}>
      {([['admins','ادمین‌ها','Admins'],['candidates','انتصاب ادمین','Appoint admin'],['audit','گزارش دسترسی','Access audit']] as const).map(([id,f,e]) => <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => {setTab(id); setSelected(null); setMessage('');}}>{fa ? f : e}</button>)}
      {([['کاربران','Users'],['دوره‌ها','Courses'],['مدرسان','Teachers'],['مقالات','Articles'],['پادکست‌ها','Podcasts'],['سفارش‌ها','Orders'],['مالی','Finance'],['تیکت‌ها','Tickets'],['گزارش‌ها','Reports'],['تنظیمات','Settings']] as const).map(([f,e]) => <button key={e} type="button" disabled>{fa ? f : e}<small>{fa ? 'به‌زودی' : 'Soon'}</small></button>)}
    </nav><section className="administration-card">
      {message && <p className="administration-message" role="status">{message} <button type="button" onClick={() => { setSelected(null); void load(); }}>{fa ? 'تازه‌سازی' : 'Refresh'}</button></p>}
      {selected ? <><button type="button" className="administration-back" onClick={() => { setSelected(null); setReason(''); }}>{fa ? 'بازگشت به ادمین‌ها' : 'Back to admins'}</button><h2>{selected.displayName}</h2><p className="administration-muted">{fa ? 'مجوزها را انتخاب و سپس ذخیره کن. مجوزهای حوزه‌های در حال توسعه، تا تکمیل آن حوزه عملیاتی نیستند.' : 'Select permissions and save. Permissions for unfinished domains are not yet operational.'}</p><div className="administration-permissions">{catalog?.permissions.map(p => <label key={p}><input type="checkbox" checked={draft.includes(p)} disabled={busy} onChange={e => setDraft(old => e.target.checked ? [...old,p] : old.filter(x => x !== p))} /><span>{fa ? labelPermission(p) : p}</span></label>)}</div><label className="administration-reason">{fa ? 'دلیل تغییر (اختیاری)' : 'Reason (optional)'}<textarea maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button className="administration-primary" type="button" disabled={busy} onClick={() => void save()}>{fa ? 'ذخیره تغییرات' : 'Save changes'}</button></> : <>
      {tab === 'admins' && <><h2>{fa ? 'ادمین‌ها' : 'Administrators'}</h2><p className="administration-muted">{fa ? 'برای مشاهده و ویرایش مجوزها، ادمین را انتخاب کن.' : 'Select an administrator to manage permissions.'}</p>{admins.length ? admins.map(a => <div className="administration-row" key={a.userId}><div><strong>{a.displayName}</strong><small dir="ltr">{a.userId}</small><small>{fa ? `${a.permissions.length} مجوز` : `${a.permissions.length} permissions`}</small></div><button type="button" onClick={() => {setSelected(a); setDraft([...a.permissions]); setReason('');}}>{fa ? 'جزئیات' : 'Details'}</button></div>) : <p className="administration-muted">{fa ? 'ادمینی وجود ندارد.' : 'No administrators found.'}</p>}{adminCursor && <button className="administration-more" disabled={busy} onClick={() => void more('admins')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      {tab === 'candidates' && <><h2>{fa ? 'انتصاب ادمین' : 'Appoint administrator'}</h2><p className="administration-muted">{fa ? 'کاربران فعال و واجد شرایط برای انتصاب' : 'Active users eligible for appointment'}</p>{candidates.length ? candidates.map(c => <div className="administration-row" key={c.userId}><div><strong>{c.displayName}</strong><small dir="ltr">{c.userId}</small></div><button type="button" disabled={busy} onClick={() => void appoint(c)}>{fa ? 'انتصاب' : 'Appoint'}</button></div>) : <p className="administration-muted">{fa ? 'کاربر واجد شرایطی پیدا نشد.' : 'No eligible users found.'}</p>}{candidateAfter && <button className="administration-more" disabled={busy} onClick={() => void more('candidates')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      {tab === 'audit' && <><h2>{fa ? 'گزارش تغییر دسترسی' : 'Access audit'}</h2><p className="administration-muted">{fa ? 'تاریخچه انتصاب و تغییر مجوزها، فقط برای مالک' : 'Owner-only administrator access changes'}</p>{audit.length ? audit.map(a => <div className="administration-audit" key={a.id}><strong>{a.action === 'admin_appointed' ? (fa ? 'انتصاب ادمین' : 'Admin appointed') : a.action === 'admin_removed' ? (fa ? 'حذف نقش ادمین' : 'Admin removed') : (fa ? 'تغییر مجوزها' : 'Permissions changed')}</strong><small dir="ltr">{fa ? 'شناسه هدف: ' : 'Target: '}{a.targetId}</small><small dir="ltr">{fa ? 'شناسه انجام‌دهنده: ' : 'Actor: '}{a.actorId}</small><small>{new Date(a.createdAt).toLocaleString(fa ? 'fa-IR' : 'en-US', {timeZone:'Asia/Tehran'})} {fa ? '(تهران)' : '(Tehran)'}</small>{a.reason && <p>{a.reason}</p>}<details><summary>{fa ? 'جزئیات تغییرات' : 'Change details'}</summary><pre dir="ltr">{JSON.stringify(a.changes, null, 2)}</pre></details></div>) : <p className="administration-muted">{fa ? 'گزارشی وجود ندارد.' : 'No audit events.'}</p>}{auditCursor && <button className="administration-more" disabled={busy} onClick={() => void more('audit')}>{fa ? 'نمایش بیشتر' : 'Load more'}</button>}</>}
      </>}
    </section></div>
  </div>;
}
