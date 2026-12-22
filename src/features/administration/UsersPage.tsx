'use client';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { currentUser, AuthApiError } from '@/features/auth/auth-api';
import { accessWrite } from './access-api';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';

type User = {id:string; displayName:string; status:string; createdAt:string; isOwner:boolean; isAdmin:boolean; isTeacher:boolean};
type Detail = User & {contacts:{type:string; value:string; verified:boolean; primary:boolean}[]};
type Page = {items:User[]; nextCursor:string|null};
async function read<T>(path:string):Promise<T> {
  async function once() { const r=await fetch(`/api/v1/admin/${path}`,{credentials:'same-origin',cache:'no-store'}); if (!r.ok) throw new AuthApiError(r.status,'request'); return r.json() as Promise<{data:T}>; }
  try { return (await once()).data; } catch(e) { if (!(e instanceof AuthApiError) || e.status!==401 || !await currentUser()) throw e; return (await once()).data; }
}
export function UsersPage({ searchRequest }: { searchRequest: { value: string; id: number } | null }) {
  const {language}=useLocale(); const fa=language==='fa';
  const [confirmUser,setConfirmUser]=useState<User|null>(null); const [confirmName,setConfirmName]=useState('');
  const [query,setQuery]=useState(''); const [pages,setPages]=useState<Page[]>([]); const [index,setIndex]=useState(0); const [selected,setSelected]=useState<Detail|null>(null); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  const requestVersion = useRef(0);
  const load=useCallback(async (q:string) => {const version=++requestVersion.current;setBusy(true);setError('');try {const p=await read<Page>(`users?q=${encodeURIComponent(q)}`);if(version!==requestVersion.current)return;setPages([p]);setIndex(0);}catch {if(version===requestVersion.current){setPages([]);setError('load')}}finally{if(version===requestVersion.current)setBusy(false)}},[]);
  const initialSearch = useRef<string | null>(null);
  useEffect(()=>{
    let active = true;
    if(initialSearch.current === null) { try { initialSearch.current=sessionStorage.getItem('admin-user-search') ?? '';sessionStorage.removeItem('admin-user-search'); } catch { initialSearch.current=''; } }
    const q = initialSearch.current;
    const version = requestVersion;
    void Promise.resolve().then(()=>{if(active){setQuery(q);void load(q)}});
    return ()=>{active=false;version.current++};
  },[load]);
  useEffect(()=>{if(!searchRequest)return;void Promise.resolve().then(()=>{setSelected(null);setQuery(searchRequest.value);void load(searchRequest.value)})},[searchRequest,load]);
  async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}setBusy(true);setError('');try{const p=await read<Page>(`users?q=${encodeURIComponent(query)}&after=${encodeURIComponent(cursor)}`);setPages(a=>[...a,p]);setIndex(i=>i+1)}catch{setError('load')}finally{setBusy(false)}}
  async function detail(id:string){setBusy(true);setError('');try{setSelected(await read<Detail>(`users/${encodeURIComponent(id)}`))}catch{setError('detail')}finally{setBusy(false)}}
  async function appoint(u:User){if(busy||confirmName !== u.displayName)return;setConfirmUser(null);setConfirmName('');setBusy(true);setError('');try{await accessWrite('admins','POST',{userId:u.id});await load(query)}catch{setError('appointment')}finally{setBusy(false)}}
  const page=pages[index];
  const statusLabel=(status:string) => ({active:fa?'فعال':'Active',pending:fa?'در انتظار تأیید':'Pending',suspended:fa?'غیرفعال':'Suspended',deleted:fa?'حذف‌شده':'Deleted'}[status] ?? status);
  return <section className="administration-card users-card">
    <header className="users-header"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="user" /></span><div><h1>{fa?'مدیریت کاربران':'User management'}</h1><p>{fa?'مشاهده و مدیریت حساب‌های کاربری':'View and manage user accounts'}</p></div></header>
    {selected ? <div className="users-detail"><button className="administration-back" type="button" onClick={()=>setSelected(null)}>{fa?'بازگشت به فهرست':'Back to users'}</button><div className="users-detail__title"><span className="users-avatar" aria-hidden="true"><DashboardIcon name="user" /></span><div><h2>{selected.displayName}</h2></div></div><div className="users-detail__info"><div><span>{fa?'وضعیت حساب':'Account status'}</span><strong>{statusLabel(selected.status)}</strong></div>{selected.contacts.map((c,i)=><div key={`${c.type}-${i}`}><span>{c.type==='email'?(fa?'ایمیل':'Email'):(fa?'موبایل':'Phone')}</span><strong dir="auto">{c.value}</strong><small className={c.verified?'users-verified':'users-unverified'}>{c.verified?(fa?'تأیید شده':'Verified'):(fa?'تأیید نشده':'Unverified')}</small></div>)}</div><p className="users-hint users-detail__note">{fa?'خرید دوره و تراکنش واقعی هنوز پیاده‌سازی نشده‌اند.':'Real course purchases and transactions are not implemented yet.'}</p></div> : <><p className="users-hint users-search-hint">{fa?'از نوار بالا، ابتدای نام، ایمیل یا شماره را جست‌وجو کن.':'Use the search bar above to find a name, email or phone prefix.'}</p>
      {page?.items.length ? <div className="users-list">{page.items.map(u=><article className="users-row" key={u.id}><div className="users-identity"><span className="users-avatar" aria-hidden="true"><DashboardIcon name="user" /></span><div className="users-identity__text"><strong dir="auto">{u.displayName}</strong><span className={`users-status${u.status === 'active' ? ' is-active' : ''}`}>{[u.isOwner && (fa?'مالک':'Owner'),u.isAdmin && (fa?'ادمین':'Admin'),u.isTeacher && (fa?'مدرس':'Teacher')].filter(Boolean).join(' · ') || (fa?'کاربر عادی':'User')}</span></div></div><div className="users-actions"><button className="users-action users-action--details" type="button" disabled={busy} onClick={()=>void detail(u.id)}>{fa?'جزئیات':'Details'}</button><button className="users-action users-action--appoint" type="button" disabled={busy||u.isOwner||u.isAdmin||u.status!=='active'} onClick={()=>{setConfirmUser(u);setConfirmName('')}}>{fa?'انتصاب ادمین':'Appoint admin'}</button><button className="users-action" type="button" disabled title={fa?'هنوز آماده نیست':'Coming soon'}>{fa?'ویرایش · به‌زودی':'Edit · Soon'}</button><button className="users-action" type="button" disabled title={fa?'هنوز آماده نیست':'Coming soon'}>{fa?'حذف · به‌زودی':'Delete · Soon'}</button></div></article>)}</div> : !busy && pages.length>0 ? <div className="users-empty"><span aria-hidden="true"><DashboardIcon name="user" /></span><strong>{fa?'کاربری پیدا نشد':'No users found'}</strong><p>{fa?'عبارت جست‌وجو را تغییر بده و دوباره تلاش کن.':'Try another search term.'}</p></div>:null}
      {page && (index>0||page.nextCursor) && <nav className="users-pagination" aria-label={fa?'صفحه‌بندی کاربران':'Users pagination'}><button disabled={busy||index===0} onClick={()=>setIndex(i=>i-1)}>{fa?'قبلی':'Previous'}</button><span>{fa?'صفحه':'Page'} {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(index+1)}</span><button disabled={busy||!page.nextCursor} onClick={()=>void next()}>{fa?'بعدی':'Next'}</button></nav>}</>}
    {confirmUser && <div className="users-confirm-overlay" onKeyDown={e=>{if(e.key==='Escape'&&!busy)setConfirmUser(null)}}><div className="users-confirm" role="dialog" aria-modal="true" aria-labelledby="users-confirm-title"><h3 id="users-confirm-title">{fa?'تأیید انتصاب ادمین':'Confirm admin appointment'}</h3><p>{fa?'برای تأیید نام کاربر را وارد کن:':'Type the user name to confirm:'} <strong>{confirmUser.displayName}</strong></p><input autoFocus aria-label={fa?'نام کاربر':'User name'} value={confirmName} onChange={e=>setConfirmName(e.target.value)} /><div><button onClick={()=>setConfirmUser(null)}>{fa?'انصراف':'Cancel'}</button><button disabled={busy||confirmName!==confirmUser.displayName} onClick={()=>void appoint(confirmUser)}>{fa?'تأیید انتصاب':'Confirm'}</button></div></div></div>}
    {busy && <p role="status">{fa?'در حال دریافت اطلاعات…':'Loading…'}</p>}{error && <p role="alert" className="administration-message">{error==='appointment'?(fa?'انتصاب ناموفق بود یا نتیجه مشخص نیست؛ پیش از تلاش دوباره فهرست را تازه کن.':'Appointment failed or result is unknown; refresh before retrying.'):(fa?'دریافت اطلاعات ممکن نشد؛ دوباره تلاش کن.':'Unable to load data; retry.')} <button onClick={()=>void load(query)}>{fa?'تلاش دوباره':'Retry'}</button></p>}
  </section>;
}
