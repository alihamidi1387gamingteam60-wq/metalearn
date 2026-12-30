'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthApiError } from '@/features/auth/auth-api';
import { showToast } from '@/components/ui/toast/toast';
import { useLocale } from '@/hooks/use-locale';
import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';
import { accessGet, getAdminDetail, updateAdminPermissions, adminChangeError, type AdminDetail } from './access-api';
import { ConfirmUserAction } from './ConfirmUserAction';

import {labelPermission} from './permission-labels';

const permissionDescriptions: Record<string, {fa:string; en:string}> = {
  'notifications:delete': {fa:'حذف دائمی اعلان‌های قابل مشاهده؛ حذف برای همهٔ گیرندگان اعمال می‌شود.', en:'Permanently delete visible notifications for every recipient.'},
  'notifications:send': {fa:'ساخت و ارسال اعلان عمومی به Owner، همهٔ ادمین‌ها و مدرسان؛ ادمین‌ها و مدرسان آینده هم آن را می‌بینند.', en:'Send broadcasts visible to the Owner and all current and future administrators and teachers.'},
  'comments:articles:moderate': {fa:'در آینده: بررسی و مدیریت دیدگاه‌های مقاله؛ تأیید دیدگاه خود مجاز نیست. هنوز فعال نشده است.', en:'Future: moderate article comments; self-approval is forbidden. Not active yet.'},
  'articles:update': {fa:'مشاهده همهٔ مقاله‌های منتشرشده و مقاله‌های خود، ساخت و ذخیرهٔ پیش‌نویس و ارسال مقاله برای بررسی. پس از داشتن دسترسی مقاله، ویرایش و حذف مقاله‌های خود به مجوز جدا نیاز ندارد.', en:'View published articles and your own articles, create drafts and submit articles for review. Once granted article access, editing or deleting your own articles requires no separate grant.'},
  'articles:approve': {fa:'مشاهده، اصلاح و انتشار یا رد مقاله‌های ارسالی دیگران؛ بررسی مقاله یا درخواست ارسالی خود مجاز نیست.', en:'View, edit and publish or reject article submissions by others; reviewing your own work or submission is forbidden.'},
  'articles:edit-others': {fa:'ارسال ویرایش مقاله‌های دیگران برای بررسی؛ انتشار مستقیم مجاز نیست.', en:'Submit edits to others’ articles for review; direct publication is not allowed.'},
  'articles:delete': {fa:'حذف دائمی مقاله‌های منتشرشدهٔ دیگران همراه نسخه‌ها و تصاویر آن‌ها؛ با داشتن دسترسی مقاله، حذف مقالهٔ خود مجوز جدا نمی‌خواهد.', en:'Permanently delete others’ published articles, revisions and images; deleting your own requires no separate grant.'},
  'comments:podcasts:moderate': {fa:'مشاهده صف و دیدگاه‌های منتشرشده پادکست و بررسی، ویرایش یا حذف آن‌ها؛ تأیید دیدگاه خود مجاز نیست و حذف، همه پاسخ‌های زیر آن را حذف می‌کند.', en:'View and moderate pending and published podcast comments; self-approval is prohibited and deletion includes all replies.'},
  'podcasts:update': {fa:'مشاهده همهٔ پادکست‌های منتشرشده و پادکست‌های خود، ارسال پادکست و مدیریت دیدگاه‌های پادکست‌های خود؛ ویرایش و حذف اثر خود مجوز جدا نمی‌خواهد و تأیید دیدگاه خود مجاز نیست.', en:'View all published podcasts and your own, submit podcasts and manage comments on your own podcasts; editing or deleting your own requires no separate grant, and self-approval is prohibited.'},
  'podcasts:approve': {fa:'مشاهده، اصلاح و انتشار یا رد پادکست‌های ارسالی دیگران؛ رد نسخهٔ ارسالی را حذف می‌کند و بررسی اثر یا درخواست خود مجاز نیست.', en:'View, edit and publish or reject podcast submissions by others; rejection removes the submitted revision. Self-review is forbidden.'},
  'podcasts:edit-others': {fa:'ارسال ویرایش پادکست‌های دیگران برای بررسی؛ انتشار مستقیم مجاز نیست.', en:'Submit edits to other authors’ podcasts for review; direct publication is not allowed.'},
  'podcasts:delete': {fa:'حذف دائمی پادکست‌های منتشرشدهٔ دیگران همراه نسخه‌ها و فایل‌های آن‌ها؛ حذف پادکست خود مجوز جدا نمی‌خواهد.', en:'Permanently delete others’ published podcasts, revisions and files; deleting your own requires no separate grant.'}
};
const permissionGroups = [
  { id:'default', fa:'پیش‌فرض', en:'Default' },
  { id:'users', fa:'کاربران', en:'Users' },
  { id:'review', fa:'بررسی و تأیید', en:'Review & approval' },
  { id:'finance', fa:'مالی', en:'Finance' },
  { id:'content', fa:'محتوا', en:'Content' },
  { id:'access', fa:'ادمین و دسترسی', en:'Admin & access' },
  { id:'operations', fa:'عملیات', en:'Operations' },
  { id:'other', fa:'سایر', en:'Other' }
] as const;
type PermissionGroup = typeof permissionGroups[number]['id'];
function permissionGroup(permission:string, defaults:string[]):PermissionGroup {
  if (defaults.includes(permission)) return 'default';
  const [domain, action] = permission.split(':');
  if (domain === 'admins' || domain === 'access-audit') return 'access';
  if (['orders','payments','wallets'].includes(domain)) return 'finance';
  if (domain === 'comments' || action === 'review' || action === 'approve') return 'review';
  if (domain === 'users') return 'users';
  if (['teachers','courses','articles','podcasts','website','media','teacher-content'].includes(domain)) return 'content';
  if (['tickets','roadmaps','reports','notifications'].includes(domain)) return 'operations';
  return 'other';
}

export function AdminDetailPage({userId}:{userId:string}) {
  const {language}=useLocale();const fa=language==='fa';const router=useRouter();
  const [state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading');
  const [admin,setAdmin]=useState<AdminDetail|null>(null);const [catalog,setCatalog]=useState<string[]>([]);const [defaults,setDefaults]=useState<string[]>([]);
  const [activeGroup,setActiveGroup]=useState<PermissionGroup>('default');const tabRefs=useRef<Partial<Record<PermissionGroup,HTMLButtonElement>>>({});
  const [draft,setDraft]=useState<string[]>([]);const [reason,setReason]=useState('');const [busy,setBusy]=useState(false);const [confirm,setConfirm]=useState(false);const [message,setMessage]=useState('');
  const load=useCallback(async()=>{
    setState('loading');setMessage('');
    try { const [detail,permissions]=await Promise.all([getAdminDetail(userId),accessGet<{data:{permissions:string[];defaults:string[]}}>('catalog')]);setAdmin(detail);setDraft([...detail.permissions]);setCatalog(permissions.data.permissions);setDefaults(permissions.data.defaults);setReason('');setState('ready'); }
    catch(error) {setState(error instanceof AuthApiError && error.status===404?'missing':'error');}
  },[userId]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  const visibleGroups=permissionGroups.filter(group=>group.id==='default'||catalog.some(p=>permissionGroup(p,defaults)===group.id));
  const changed=!!admin&&(draft.length!==admin.permissions.length||draft.some(p=>!admin.permissions.includes(p)));
  async function save(confirmed=false) {
    if(!admin||busy||!changed)return;
    if(draft.length===0&&!confirmed){setConfirm(true);return;}
    setBusy(true);setMessage('');
    try {await updateAdminPermissions(admin,draft,reason);showToast(draft.length===0?{fa:'نقش ادمین با موفقیت حذف شد.',en:'Administrator role removed successfully.'}:{fa:'تغییرات مجوزها با موفقیت ذخیره شد.',en:'Permission changes saved successfully.'},'success');guardedPush(router,'/admin/admins');}
    catch(error){setMessage(adminChangeError(error,fa));}finally{setBusy(false)}
  }
  if(state!=='ready'||!admin) return <div className="admin-user-detail"><Link href="/admin/admins" className="admin-detail-back">{fa?'بازگشت به ادمین‌ها':'Back to admins'}</Link><section className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت اطلاعات ادمین…':'Loading administrator…'):state==='missing'?(fa?'ادمین پیدا نشد.':'Administrator not found.'):<>{fa?'دریافت اطلاعات ادمین ممکن نشد.':'Could not load administrator details.'} <button onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></>}</section></div>;
  return <div className="administration"><section className="administration-card admin-card-rings">
    {message&&<p className="administration-message" role="alert">{message} <button onClick={()=>void load()}>{fa?'تازه‌سازی':'Refresh'}</button></p>}
    <div className="admin-permission-head"><h2 className="admin-permission-badge"><span dir="auto">{admin.displayName}</span><span aria-hidden="true">-</span><span>{fa?'تاریخ انتصاب: ':'Appointed: '}<time dateTime={admin.appointedAt} title={fa?'زمان ثبت‌شده در پایگاه داده':'Database recorded time'}>{formatStoredDateTime(admin.appointedAt,language)}</time></span></h2><Link href="/admin/admins" className="admin-detail-back">{fa?'بازگشت به ادمین‌ها':'Back to admins'}</Link></div>
    <p className="administration-muted administration-permissions-hint">{fa?'مجوزها را انتخاب و سپس ذخیره کن. مجوزهای حوزه‌های در حال توسعه، تا تکمیل آن حوزه عملیاتی نیستند.':'Select permissions and save. Permissions for unfinished domains are not yet operational.'}</p>
    <div className="permission-tabs" role="tablist" aria-label={fa?'دسته‌بندی مجوزها':'Permission categories'}>{visibleGroups.map((group,index)=><button key={group.id} ref={node=>{if(node)tabRefs.current[group.id]=node;}} id={`permission-tab-${group.id}`} type="button" role="tab" aria-selected={activeGroup===group.id} aria-controls="permission-panel" tabIndex={activeGroup===group.id?0:-1} onClick={()=>setActiveGroup(group.id)} onKeyDown={event=>{let next=index;if(event.key==='ArrowRight')next=(index+(fa?-1:1)+visibleGroups.length)%visibleGroups.length;else if(event.key==='ArrowLeft')next=(index+(fa?1:-1)+visibleGroups.length)%visibleGroups.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=visibleGroups.length-1;else return;event.preventDefault();const id=visibleGroups[next].id;setActiveGroup(id);tabRefs.current[id]?.focus();}}>{fa?group.fa:group.en}</button>)}</div>
    <div id="permission-panel" role="tabpanel" aria-labelledby={`permission-tab-${activeGroup}`} className="permission-panel"><div className="permission-panel-heading"><strong>{fa?visibleGroups.find(g=>g.id===activeGroup)?.fa:visibleGroups.find(g=>g.id===activeGroup)?.en}</strong></div>
    <div className="administration-permissions">{catalog.filter(p=>p!=='articles:read'&&permissionGroup(p,defaults)===activeGroup).map(p=><label key={p} className="permission-item"><span className="permission-item-copy"><span className="permission-item-name">{fa?labelPermission(p):p==='users:sessions:revoke'?'Sessions — revoke':p}</span>{permissionDescriptions[p] && <small>{fa?permissionDescriptions[p].fa:permissionDescriptions[p].en}</small>}</span><span className="permission-switch"><input type="checkbox" role="switch" checked={draft.includes(p)} disabled={busy} onChange={e=>setDraft(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))} /><span className="permission-switch-track" aria-hidden="true"><span className="permission-switch-thumb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg></span></span></span></label>)}</div></div>
    <label className="administration-reason">{fa?'دلیل تغییر (اختیاری)':'Reason (optional)'}<textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} /><small className="administration-muted">{fa?'دلیل همراه با تغییر مجوزها ثبت می‌شود.':'The reason is saved along with permission changes.'}</small></label>
    <button className="administration-primary" type="button" disabled={busy||!changed} onClick={()=>void save()}>{fa?'ذخیره تغییرات':'Save changes'}</button>
  </section>{confirm&&<ConfirmUserAction name={admin.displayName} message={fa?'نقش و دسترسی‌های ادمین این کاربر حذف می‌شوند؛ حساب کاربری و نقش‌های دیگر او باقی می‌مانند.':'This removes the administrator role and permissions; the user account and other roles remain.'} onCancel={()=>setConfirm(false)} onConfirm={()=>{setConfirm(false);void save(true)}} />}</div>;
}
