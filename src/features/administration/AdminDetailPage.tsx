'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthApiError } from '@/features/auth/auth-api';
import { showToast } from '@/components/ui/toast/toast';
import { useLocale } from '@/hooks/use-locale';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { accessGet, getAdminDetail, updateAdminPermissions, adminChangeError, type AdminDetail } from './access-api';
import { ConfirmUserAction } from './ConfirmUserAction';

const groups: Record<string, string> = { admins:'ادمین‌ها', 'access-audit':'گزارش دسترسی', users:'کاربران', teachers:'مدرسان', courses:'دوره‌ها', articles:'مقالات', podcasts:'پادکست‌ها', website:'وب‌سایت', media:'رسانه', tickets:'تیکت‌ها', roadmaps:'نقشه راه', reports:'گزارش‌ها', orders:'سفارش‌ها', payments:'پرداخت‌ها', wallets:'کیف پول', notifications:'اعلان‌ها', 'teacher-content':'محتوای مدرس' };
const labels: Record<string, string> = { read:'مشاهده', update:'ویرایش', suspend:'تعلیق و فعال‌سازی', revoke:'لغو نشست‌ها', delete:'حذف', review:'بررسی', approve:'تأیید', manage:'مدیریت', reply:'پاسخ', send:'ارسال', delegate:'واگذاری', contacts:'اطلاعات تماس', sessions:'نشست‌ها' };
export function labelPermission(value: string) { const [group, ...parts] = value.split(':'); return `${groups[group] ?? group} — ${parts.map(p => labels[p] ?? p).join(' / ')}`; }

export function AdminDetailPage({userId}:{userId:string}) {
  const {language}=useLocale();const fa=language==='fa';const router=useRouter();
  const [state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading');
  const [admin,setAdmin]=useState<AdminDetail|null>(null);const [catalog,setCatalog]=useState<string[]>([]);
  const [draft,setDraft]=useState<string[]>([]);const [reason,setReason]=useState('');const [busy,setBusy]=useState(false);const [confirm,setConfirm]=useState(false);const [message,setMessage]=useState('');
  const load=useCallback(async()=>{
    setState('loading');setMessage('');
    try { const [detail,permissions]=await Promise.all([getAdminDetail(userId),accessGet<{data:{permissions:string[]}}>('catalog')]);setAdmin(detail);setDraft([...detail.permissions]);setCatalog(permissions.data.permissions);setReason('');setState('ready'); }
    catch(error) {setState(error instanceof AuthApiError && error.status===404?'missing':'error');}
  },[userId]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  const changed=!!admin&&(draft.length!==admin.permissions.length||draft.some(p=>!admin.permissions.includes(p)));
  async function save(confirmed=false) {
    if(!admin||busy||!changed)return;
    if(draft.length===0&&!confirmed){setConfirm(true);return;}
    setBusy(true);setMessage('');
    try {await updateAdminPermissions(admin,draft,reason);showToast(draft.length===0?{fa:'نقش ادمین با موفقیت حذف شد.',en:'Administrator role removed successfully.'}:{fa:'تغییرات مجوزها با موفقیت ذخیره شد.',en:'Permission changes saved successfully.'},'success');router.push('/admin/admins');}
    catch(error){setMessage(adminChangeError(error,fa));}finally{setBusy(false)}
  }
  if(state!=='ready'||!admin) return <div className="admin-user-detail"><Link href="/admin/admins" className="admin-detail-back">{fa?'بازگشت به ادمین‌ها':'Back to admins'}</Link><section className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت اطلاعات ادمین…':'Loading administrator…'):state==='missing'?(fa?'ادمین پیدا نشد.':'Administrator not found.'):<>{fa?'دریافت اطلاعات ادمین ممکن نشد.':'Could not load administrator details.'} <button onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></>}</section></div>;
  return <div className="administration"><section className="administration-card admin-card-rings">
    {message&&<p className="administration-message" role="alert">{message} <button onClick={()=>void load()}>{fa?'تازه‌سازی':'Refresh'}</button></p>}
    <div className="admin-permission-head"><h2 className="admin-permission-badge"><span dir="auto">{admin.displayName}</span><span aria-hidden="true">-</span><span>{fa?'تاریخ انتصاب: ':'Appointed: '}<time dateTime={admin.appointedAt} title={fa?'زمان ثبت‌شده در پایگاه داده':'Database recorded time'}>{formatStoredDateTime(admin.appointedAt,language)}</time></span></h2><Link href="/admin/admins" className="admin-detail-back">{fa?'بازگشت به ادمین‌ها':'Back to admins'}</Link></div>
    <p className="administration-muted">{fa?'مجوزها را انتخاب و سپس ذخیره کن. مجوزهای حوزه‌های در حال توسعه، تا تکمیل آن حوزه عملیاتی نیستند.':'Select permissions and save. Permissions for unfinished domains are not yet operational.'}</p>
    <div className="administration-permissions">{catalog.map(p=><label key={p}><input type="checkbox" checked={draft.includes(p)} disabled={busy} onChange={e=>setDraft(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))} /><span>{fa?labelPermission(p):p}</span></label>)}</div>
    <label className="administration-reason">{fa?'دلیل تغییر (اختیاری)':'Reason (optional)'}<textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} /><small className="administration-muted">{fa?'دلیل همراه با تغییر مجوزها ثبت می‌شود.':'The reason is saved along with permission changes.'}</small></label>
    <button className="administration-primary" type="button" disabled={busy||!changed} onClick={()=>void save()}>{fa?'ذخیره تغییرات':'Save changes'}</button>
  </section>{confirm&&<ConfirmUserAction name={admin.displayName} message={fa?'نقش و دسترسی‌های ادمین این کاربر حذف می‌شوند؛ حساب کاربری و نقش‌های دیگر او باقی می‌مانند.':'This removes the administrator role and permissions; the user account and other roles remain.'} onCancel={()=>setConfirm(false)} onConfirm={()=>{setConfirm(false);void save(true)}} />}</div>;
}
