'use client';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { useRouter } from 'next/navigation';
import { adminGet } from './admin-api';
import { CursorPagination } from '@/components/ui/pagination/CursorPagination';
import { accessWrite } from './access-api';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';

type User = {id:string; displayName:string; status:string; isOwner:boolean; isAdmin:boolean; isTeacher:boolean};
type Page = {items:User[]; nextCursor:string|null};
export function UsersPage({ searchRequest }: { searchRequest: { value: string; id: number } | null }) {
  const {language}=useLocale(); const fa=language==='fa'; const router=useRouter();
  const [confirmUser,setConfirmUser]=useState<User|null>(null); const [confirmName,setConfirmName]=useState('');
  const [query,setQuery]=useState(''); const [pages,setPages]=useState<Page[]>([]); const [index,setIndex]=useState(0); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const requestVersion = useRef(0);
  const load=useCallback(async (q:string) => {const version=++requestVersion.current;setBusy(true);setError('');try {const p=await adminGet<Page>(`users?q=${encodeURIComponent(q)}`);if(version!==requestVersion.current)return;setPages([p]);setIndex(0);}catch {if(version===requestVersion.current){setPages([]);setError('load')}}finally{if(version===requestVersion.current)setBusy(false)}},[]);
  const initialSearch = useRef<string | null>(null);
  useEffect(()=>{
    let active = true;
    if(initialSearch.current === null) { try { initialSearch.current=sessionStorage.getItem('admin-user-search') ?? '';sessionStorage.removeItem('admin-user-search'); } catch { initialSearch.current=''; } }
    const q = initialSearch.current;
    const version = requestVersion;
    void Promise.resolve().then(()=>{if(active){setQuery(q);void load(q)}});
    return ()=>{active=false;version.current++};
  },[load]);
  useEffect(()=>{if(!searchRequest)return;void Promise.resolve().then(()=>{setQuery(searchRequest.value);void load(searchRequest.value)})},[searchRequest,load]);
  async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}setBusy(true);setError('');try{const p=await adminGet<Page>(`users?q=${encodeURIComponent(query)}&after=${encodeURIComponent(cursor)}`);setPages(a=>[...a,p]);setIndex(i=>i+1)}catch{setError('load')}finally{setBusy(false)}}
  async function appoint(u:User){if(busy||confirmName !== u.displayName)return;setConfirmUser(null);setConfirmName('');setBusy(true);setError('');try{await accessWrite('admins','POST',{userId:u.id});await load(query)}catch{setError('appointment')}finally{setBusy(false)}}
  const page=pages[index];
  return <section className="administration-card users-card">
    <header className="users-header"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="user" /></span><div><h1>{fa?'مدیریت کاربران':'User management'}</h1><p>{fa?'مشاهده و مدیریت حساب‌های کاربری':'View and manage user accounts'}</p></div></header>
    <p className="users-hint users-search-hint">{fa?'از نوار بالا، ابتدای نام، ایمیل یا شماره را جست‌وجو کن.':'Use the search bar above to find a name, email or phone prefix.'}</p>
      {page?.items.length ? <div className="users-list">{page.items.map(u=><article className="users-row" key={u.id}><div className="users-identity"><span className="users-avatar" aria-hidden="true"><DashboardIcon name="user" /></span><div className="users-identity__text"><strong dir="auto">{u.displayName}</strong><span className={`users-status${u.status === 'active' ? ' is-active' : ''}`}>{[u.isOwner && (fa?'مالک':'Owner'),u.isAdmin && (fa?'ادمین':'Admin'),u.isTeacher && (fa?'مدرس':'Teacher')].filter(Boolean).join(' · ') || (fa?'کاربر عادی':'User')}</span></div></div><div className="users-actions"><button className="users-action users-action--details" type="button" disabled={busy} onClick={()=>router.push(`/admin/users/${encodeURIComponent(u.id)}`)}>{fa?'جزئیات':'Details'}</button><button className="users-action users-action--appoint" type="button" disabled={busy||u.isOwner||u.isAdmin||u.status!=='active'} onClick={()=>{setConfirmUser(u);setConfirmName('')}}>{fa?'انتصاب ادمین':'Appoint admin'}</button><button className="users-action" type="button" disabled title={fa?'هنوز آماده نیست':'Coming soon'}>{fa?'ویرایش · به‌زودی':'Edit · Soon'}</button><button className="users-action" type="button" disabled title={fa?'هنوز آماده نیست':'Coming soon'}>{fa?'حذف · به‌زودی':'Delete · Soon'}</button></div></article>)}</div> : !busy && pages.length>0 ? <div className="users-empty"><span aria-hidden="true"><DashboardIcon name="user" /></span><strong>{fa?'کاربری پیدا نشد':'No users found'}</strong><p>{fa?'عبارت جست‌وجو را تغییر بده و دوباره تلاش کن.':'Try another search term.'}</p></div>:null}
      {page && <CursorPagination index={index} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی کاربران':'Users pagination'} className="users-pagination" />}
    {confirmUser && <div className="users-confirm-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setConfirmUser(null)}}><div className="users-confirm" role="dialog" aria-modal="true" aria-labelledby="users-confirm-title"><h3 id="users-confirm-title">{fa?'تأیید انتصاب ادمین':'Confirm admin appointment'}</h3><p>{fa?'برای تأیید نام کاربر را وارد کن:':'Type the user name to confirm:'} <strong>{confirmUser.displayName}</strong></p><input autoFocus aria-label={fa?'نام کاربر':'User name'} value={confirmName} onChange={e=>setConfirmName(e.target.value)} /><div><button onClick={()=>setConfirmUser(null)}>{fa?'انصراف':'Cancel'}</button><button disabled={busy||confirmName!==confirmUser.displayName} onClick={()=>void appoint(confirmUser)}>{fa?'تأیید انتصاب':'Confirm'}</button></div></div></div>}
    {busy && <p role="status">{fa?'در حال دریافت اطلاعات…':'Loading…'}</p>}{error && <p role="alert" className="administration-message">{error==='appointment'?(fa?'انتصاب ناموفق بود یا نتیجه مشخص نیست؛ پیش از تلاش دوباره فهرست را تازه کن.':'Appointment failed or result is unknown; refresh before retrying.'):(fa?'دریافت اطلاعات ممکن نشد؛ دوباره تلاش کن.':'Unable to load data; retry.')} <button onClick={()=>void load(query)}>{fa?'تلاش دوباره':'Retry'}</button></p>}
  </section>;
}
