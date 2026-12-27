'use client';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useBackdropDismiss } from '@/hooks/use-backdrop-dismiss';
import { showToast } from '@/components/ui/toast/toast';
import { useLocale } from '@/hooks/use-locale';
import { adminDeleteResult, adminGet, adminPut } from './admin-api';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { accessWrite } from './access-api';
import { AccountRow } from './AccountRow';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';
import { HeaderCount } from './HeaderCount';

type User = {id:string; displayName:string; status:string; isOwner:boolean; isAdmin:boolean; isTeacher:boolean};
type Page = {items:User[]; nextCursor:string|null};
export function UsersPage({ searchRequest, onInitialSearch, staff = false, staffPermissions = [] }: { staff?:boolean; staffPermissions?:string[]; searchRequest: { value: string; id: number; immediate: boolean } | null; onInitialSearch: (value: string) => void }) {
  const {language}=useLocale(); const fa=language==='fa';
  const [confirmUser,setConfirmUser]=useState<User|null>(null); const [statusUser,setStatusUser]=useState<User|null>(null); const [deleteUser,setDeleteUser]=useState<User|null>(null); const [confirmName,setConfirmName]=useState('');
  const [query,setQuery]=useState(''); const [pages,setPages]=useState<Page[]>([]); const [index,setIndex]=useState(0); const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  const [countRevision,setCountRevision]=useState(0);
  const requestVersion = useRef(0);
  const queryRef = useRef('');
  const load=useCallback(async (q:string) => {const version=++requestVersion.current;setLoading(true);setError('');try {const p=await adminGet<Page>(`${staff?'staff/':''}users?q=${encodeURIComponent(q)}`);if(version!==requestVersion.current)return;setPages([p]);setIndex(0);}catch {if(version===requestVersion.current){setPages([]);setError('load')}}finally{if(version===requestVersion.current)setLoading(false)}},[staff]);
  const initialSearch = useRef<string | null>(null);
  useEffect(()=>{
    let active = true;
    if(initialSearch.current === null) { try { initialSearch.current=sessionStorage.getItem('admin-user-search') ?? '';sessionStorage.removeItem('admin-user-search'); } catch { initialSearch.current=''; } }
    const q = initialSearch.current;
    const version = requestVersion;
    void Promise.resolve().then(()=>{if(active){queryRef.current=q;setQuery(q);onInitialSearch(q);void load(q)}});
    return ()=>{active=false;version.current++};
  },[load,onInitialSearch]);
  useEffect(()=>{
    if(!searchRequest)return;
    const q=searchRequest.value;
    const versionRef=requestVersion;
    queryRef.current=q;
    ++versionRef.current;
    let active=true;
    const timer=setTimeout(()=>{if(active){setQuery(q);void load(q)}},searchRequest.immediate ? 0 : 500);
    return ()=>{active=false;clearTimeout(timer);++versionRef.current};
  },[searchRequest,load]);
  async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy||loading)return;if(pages[index+1]){setIndex(index+1);return}const version=requestVersion.current;setBusy(true);setError('');try{const p=await adminGet<Page>(`${staff?'staff/':''}users?q=${encodeURIComponent(query)}&after=${encodeURIComponent(cursor)}`);if(version!==requestVersion.current)return;setPages(a=>[...a,p]);setIndex(i=>i+1)}catch{if(version===requestVersion.current)setError('load')}finally{setBusy(false)}}
  async function appoint(u:User){if(busy||confirmName !== u.displayName)return;setConfirmUser(null);setConfirmName('');setBusy(true);setError('');try{await accessWrite('admins','POST',{userId:u.id});showToast({fa:'کاربر با موفقیت به ادمین منصوب شد.',en:'User appointed as an administrator successfully.'},'success');await load(queryRef.current)}catch{setError('appointment')}finally{setBusy(false)}}
  async function changeStatus(u:User) {
    if (busy || confirmName !== u.displayName || !['active','suspended'].includes(u.status)) return;
    setStatusUser(null); setConfirmName(''); setBusy(true); setError('');
    try {
      const result=await adminPut<{data:{status:'active'|'suspended'}}>(`${staff?'staff/':''}users/${encodeURIComponent(u.id)}/status`,{expectedStatus:u.status,confirmName});
      showToast(result.data.status==='suspended' ? {fa:'حساب کاربر با موفقیت غیرفعال شد.',en:'User account deactivated successfully.'} : {fa:'حساب کاربر با موفقیت فعال شد.',en:'User account activated successfully.'},'success');
      setPages(old=>old.map(p=>({...p,items:p.items.map(item=>item.id===u.id?{...item,status:result.data.status}:item)})));
    } catch { setError('status'); } finally { setBusy(false); }
  }
  async function deleteAccount(u:User) {
    if (busy || u.isOwner || confirmName !== u.displayName) return;
    setDeleteUser(null); setConfirmName(''); setBusy(true); setError('');
    try { const result=await adminDeleteResult<{cleanupComplete:boolean}>(`${staff?'staff/':''}users/${encodeURIComponent(u.id)}`, {confirmName}); await load(queryRef.current); setCountRevision(v=>v+1); if(result?.data?.cleanupComplete===false)setError('cleanup');else showToast({fa:'حساب کاربر با موفقیت حذف شد.',en:'User account deleted successfully.'},'success'); }
    catch { setError('delete'); } finally { setBusy(false); }
  }
  const appointBackdrop=useBackdropDismiss<HTMLDivElement>(()=>setConfirmUser(null),busy);
  const deleteBackdrop=useBackdropDismiss<HTMLDivElement>(()=>setDeleteUser(null),busy);
  const statusBackdrop=useBackdropDismiss<HTMLDivElement>(()=>setStatusUser(null),busy);
  const page=pages[index];
  const isSearching = loading || (searchRequest !== null && query !== searchRequest.value);
  return <section className="administration-card users-card">
    <header className="users-header"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="user" /></span><div><h1>{fa?'مدیریت کاربران':'User management'}</h1><p>{fa?'مشاهده و مدیریت حساب‌های کاربری':'View and manage user accounts'}</p></div><HeaderCount kind="users" staff={staff} revision={countRevision} /></header>
      {!isSearching && page?.items.length ? <div className="users-list">{page.items.map(u=><AccountRow key={u.id} name={u.displayName} label={fa ? `جزئیات ${u.displayName}` : `Details for ${u.displayName}`} href={`/admin/users/${encodeURIComponent(u.id)}`} subtitle={<span className={`users-status${u.status === 'active' ? ' is-active' : ''}`}>{[u.isOwner && (fa?'مالک':'Owner'),u.isAdmin && (fa?'ادمین':'Admin'),u.isTeacher && (fa?'مدرس':'Teacher')].filter(Boolean).join(' · ') || (fa?'کاربر عادی':'User')}{u.status==='suspended' && <> <span aria-hidden="true">-</span> <span className="users-suspended">{fa?'حساب غیرفعال':'Inactive account'}</span></>}</span>} actions={<>{!staff && <button className="users-action users-action--appoint" type="button" disabled={busy||u.isOwner||u.isAdmin||u.status!=='active'} onClick={()=>{setConfirmUser(u);setConfirmName('')}}>{fa?'انتصاب ادمین':'Appoint admin'}</button>}{(!staff||staffPermissions.includes('users:suspend')) && <button className={`users-action ${u.status==='suspended'?'users-action--activate':'users-action--suspend'}`} type="button" disabled={busy||u.isOwner||!['active','suspended'].includes(u.status)} onClick={()=>{setStatusUser(u);setConfirmName('')}}>{u.status==='suspended'?(fa?'فعال‌سازی':'Activate'):(fa?'غیرفعال‌سازی':'Deactivate')}</button>}{!staff && <button className="users-action" type="button" disabled title={fa?'هنوز آماده نیست':'Coming soon'}>{fa?'ویرایش · به‌زودی':'Edit · Soon'}</button>}{(!staff||staffPermissions.includes('users:delete')) && <button className="users-action users-action--delete" type="button" disabled={busy||u.isOwner} onClick={()=>{setDeleteUser(u);setConfirmName('')}}>{fa?'حذف دائمی':'Delete permanently'}</button>}</>} />)}</div> : !isSearching && !busy && pages.length>0 ? <div className="users-empty"><span aria-hidden="true"><DashboardIcon name="user" /></span><strong>{fa?'کاربری پیدا نشد':'No users found'}</strong><p>{fa?'عبارت جست‌وجو را تغییر بده و دوباره تلاش کن.':'Try another search term.'}</p></div>:null}
      {!isSearching && page && <CursorPagination index={index} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی کاربران':'Users pagination'} className="users-pagination" />}
    {confirmUser && <div {...appointBackdrop} className="users-confirm-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setConfirmUser(null)}}><div className="users-confirm" role="dialog" aria-modal="true" aria-labelledby="users-confirm-title"><h3 id="users-confirm-title">{fa?'تأیید انتصاب ادمین':'Confirm admin appointment'}</h3><p>{fa?'برای تأیید نام کاربر را وارد کن:':'Type the user name to confirm:'} <strong>{confirmUser.displayName}</strong></p><input autoFocus aria-label={fa?'نام کاربر':'User name'} value={confirmName} onChange={e=>setConfirmName(e.target.value)} /><div><button onClick={()=>setConfirmUser(null)}>{fa?'انصراف':'Cancel'}</button><button disabled={busy||confirmName!==confirmUser.displayName} onClick={()=>void appoint(confirmUser)}>{fa?'تأیید انتصاب':'Confirm'}</button></div></div></div>}
    {statusUser && <div {...statusBackdrop} className="users-confirm-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setStatusUser(null)}}><div className="users-confirm" role="dialog" aria-modal="true" aria-labelledby="users-status-title"><h3 id="users-status-title">{statusUser.status==='active'?(fa?'غیرفعال‌سازی حساب':'Deactivate account'):(fa?'فعال‌سازی حساب':'Activate account')}</h3><p>{statusUser.status==='active'?(fa?'با غیرفعال‌سازی، نشست‌های کاربر بسته می‌شوند و ورود او تا فعال‌سازی مجدد ممکن نیست.':'Deactivation ends the user’s sessions and prevents sign-in until reactivation.'):(fa?'کاربر پس از فعال‌سازی می‌تواند دوباره وارد شود.':'The user can sign in again after activation.')}</p><p>{fa?'برای تأیید نام کاربر را وارد کن:':'Type the user name to confirm:'} <strong dir="auto">{statusUser.displayName}</strong></p><input autoFocus aria-label={fa?'نام کاربر':'User name'} value={confirmName} onChange={e=>setConfirmName(e.target.value)} /><div><button onClick={()=>setStatusUser(null)}>{fa?'انصراف':'Cancel'}</button><button disabled={busy||confirmName!==statusUser.displayName} onClick={()=>void changeStatus(statusUser)}>{statusUser.status==='active'?(fa?'تأیید غیرفعال‌سازی':'Confirm deactivation'):(fa?'تأیید فعال‌سازی':'Confirm activation')}</button></div></div></div>}
    {deleteUser && <div {...deleteBackdrop} className="users-confirm-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setDeleteUser(null)}}><div className="users-confirm" role="dialog" aria-modal="true" aria-labelledby="users-delete-title"><h3 id="users-delete-title">{fa?'حذف دائمی کاربر':'Permanently delete user'}</h3><p>{fa?'این کار برگشت‌پذیر نیست. حساب، مشخصات، نشست‌ها، نقش‌ها، دسترسی‌ها، گردش کیف پول و گزارش‌های مرتبط حذف می‌شوند. همهٔ پادکست‌های متعلق به کاربر، شامل نسخه‌های منتشرشده و در انتظار، و فایل‌های ثبت‌شدهٔ غیرمشترک آن‌ها نیز حذف می‌شوند.':'This cannot be undone. The account, profile, sessions, roles, permissions, wallet history and related records will be deleted. All podcasts owned by this user, including published and pending versions, and their unshared registered media will also be deleted.'}</p><p className="users-delete-note">{fa?'طبق سیاست، دیدگاه‌های کاربر و همه پاسخ‌های زیر آن‌ها، حتی پاسخ‌های دیگران، باید حذف شوند؛ حذف دیدگاه‌ها هنوز پیاده‌سازی نشده است. اگر کاربر مقاله یا دوره‌ای هم داشته باشد، طبق این سیاست باید همراه حساب حذف شود؛ اما حذف مقاله، دوره و سفارش هنوز پیاده‌سازی نشده است. فایل‌های موقت آپلود، نسخه‌های پشتیبان، اطلاعات سرویس‌های بیرونی و عکس‌های قدیمیِ بدون اتصال به حساب با این عملیات تضمین‌شده پاک نمی‌شوند.':'Under the policy, the comments of this user and all replies beneath them, including replies by others, must be deleted; comment deletion is not implemented yet. Any articles or courses owned by the user must also be deleted under this policy, but article, course and order deletion is not yet implemented. Temporary uploads, backups, external services and older photos no longer linked to the account are not guaranteed to be removed by this operation.'}</p><p>{fa?'برای تأیید، نام کاربر را دقیق وارد کن:':'Type the exact user name to confirm:'} <strong dir="auto">{deleteUser.displayName}</strong></p><input autoFocus aria-label={fa?'نام کاربر':'User name'} value={confirmName} onChange={e=>setConfirmName(e.target.value)} /><div><button onClick={()=>setDeleteUser(null)}>{fa?'انصراف':'Cancel'}</button><button className="users-confirm-delete" disabled={busy||confirmName!==deleteUser.displayName} onClick={()=>void deleteAccount(deleteUser)}>{fa?'تأیید حذف دائمی':'Confirm permanent deletion'}</button></div></div></div>}
    {(busy || isSearching) && <p className="users-loading" role="status">{fa?'در حال دریافت اطلاعات…':'Loading…'}</p>}{error && <p role="alert" className="administration-message">{error==='cleanup'?(fa?'حساب و اطلاعات پادکست حذف شدند، اما پاک‌سازی برخی فایل‌ها کامل نشد؛ journal حذف را دستی بررسی کن.':'The account and podcast records were deleted, but some files could not be removed; inspect the deletion journal manually.'):error==='delete'?(fa?'حذف ناموفق بود یا نتیجه مشخص نیست؛ پیش از تلاش دوباره فهرست، عکس و journal حذف را بررسی کن.':'Deletion failed or the result is unknown; check the list, photo and deletion journal before retrying.'):error==='status'?(fa?'تغییر وضعیت ناموفق بود یا نتیجه مشخص نیست؛ پیش از تلاش دوباره فهرست را تازه کن.':'Status change failed or the result is unknown; refresh before retrying.'):error==='appointment'?(fa?'انتصاب ناموفق بود یا نتیجه مشخص نیست؛ پیش از تلاش دوباره فهرست را تازه کن.':'Appointment failed or result is unknown; refresh before retrying.'):(fa?'دریافت اطلاعات ممکن نشد؛ دوباره تلاش کن.':'Unable to load data; retry.')} <button onClick={()=>void load(query)}>{fa?'تلاش دوباره':'Retry'}</button></p>}
  </section>;
}
