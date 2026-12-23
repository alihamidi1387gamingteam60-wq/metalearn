'use client';
import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {DashboardIcon} from '@/features/dashboard/dashboard-icons';
import {adminGet} from '../admin-api';
import {AuthApiError} from '@/features/auth/auth-api';
import {AccountRow} from '../AccountRow';
import {adminDeleteResult} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {PodcastDeleteDialog} from './PodcastDeleteDialog';
import {AudioPlayer} from '@/components/ui/audio-player/AudioPlayer';
import {PodcastUploadForm} from './PodcastUploadForm';
import './podcasts.css';

type Section='mine'|'upload'|'queue'|'all';
type Item={id:string;title:string;authorName:string;status:'draft'|'pending'|'changes_requested'|'published';feedback:string|null;isOwn:boolean};
type Page={items:Item[];nextCursor:string|null;totalPublished:number};
const tabs:{id:Section;fa:string;en:string;href:string}[]=[
  {id:'all',fa:'همه پادکست‌ها',en:'All podcasts',href:'/admin/podcasts'},
  {id:'mine',fa:'پادکست‌های من',en:'My podcasts',href:'/admin/podcasts/mine'},
  {id:'upload',fa:'آپلود پادکست',en:'Upload',href:'/admin/podcasts/upload'},
  {id:'queue',fa:'لیست انتظار',en:'Review queue',href:'/admin/podcasts/queue'}
];
export function PodcastsPage({section,staffPermissions}:{section:Section;staffPermissions?:string[]}) {
  const {language}=useLocale(),fa=language==='fa';
  const has=(p:string)=>staffPermissions===undefined||staffPermissions.includes(p);
  const visible=tabs.filter(t=>has(t.id==='queue'?'podcasts:approve':'podcasts:update'));
  const [pages,setPages]=useState<Page[]>([]);
  const [index,setIndex]=useState(0);
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const [nextBusy,setNextBusy]=useState(false);
  const [errorStatus,setErrorStatus]=useState<number|null>(null);
  const fail=(error:unknown)=>{setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')};
  const [search,setSearch]=useState('');
  const request=useRef(0);
  const query=section==='all'?search.trim():'';
  const [deleteItem,setDeleteItem]=useState<Item|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
  const hideOwnerSubmissions=section==='upload'&&staffPermissions===undefined;
  const view=section==='upload'?(hideOwnerSubmissions?'mine':'working'):section;
  const endpoint=useCallback((q:string,cursor?:string)=>{const params=new URLSearchParams();if(q)params.set('q',q);if(cursor)params.set('after',cursor);const suffix=params.toString();return `podcasts/${view}${suffix?`?${suffix}`:''}`},[view]);
  const load=useCallback(async(q:string,token:number)=>{setState('loading');setNextBusy(false);try {const data=await adminGet<Page>(endpoint(q));if(request.current!==token)return;setPages([data]);setIndex(0);setState('ready')}catch(error){if(request.current===token)fail(error)}},[endpoint,setState,setIndex]);
  useEffect(()=>{const requestRef=request;const token=++requestRef.current;let timer:ReturnType<typeof setTimeout>|undefined;if(search)timer=setTimeout(()=>void load(query,token),500);else void load(query,token);return()=>{if(timer)clearTimeout(timer);++requestRef.current}},[load,query,search]);
  function reload(){const token=++request.current;void load(query,token)}
  async function next() {
    const cursor=pages[index]?.nextCursor;if(!cursor||nextBusy)return;
    if(pages[index+1]){setIndex(index+1);return}
    const token=request.current;setNextBusy(true);try {const page=await adminGet<Page>(endpoint(query,cursor));if(request.current!==token)return;setPages(old=>[...old,page]);setIndex(i=>i+1)}catch(error){if(request.current===token)fail(error)}finally{if(request.current===token)setNextBusy(false)}
  }
  async function removePodcast() {
    if(!deleteItem||deleteBusy)return;setDeleteBusy(true);setDeleteError('');
    try {const result=await adminDeleteResult<{cleanupComplete:boolean}>(`podcasts/detail/${encodeURIComponent(deleteItem.id)}`,{confirmTitle:deleteItem.title});setDeleteItem(null);if(result.data.cleanupComplete)showToast({fa:'پادکست حذف شد.',en:'Podcast deleted.'},'success');else setDeleteError(fa?'اطلاعات پادکست حذف شد، اما پاک‌سازی بعضی فایل‌ها کامل نشد؛ پوشه رسانه را بررسی کن.':'Podcast data was deleted, but some media could not be cleaned up; check storage.');reload()}
    catch {setDeleteItem(null);setDeleteError(fa?'حذف انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست و فایل‌ها را بررسی کن.':'Deletion failed or the outcome is unknown; check the list and files before retrying.');reload()}finally{setDeleteBusy(false)}
  }
  const listError=errorStatus===401?(fa?'نشست شما منقضی شده است؛ دوباره وارد حساب شوید.':'Your session has expired; please sign in again.'):errorStatus===403?(fa?'دسترسی دریافت فهرست در سرور تأیید نشد؛ مجوز پادکست و وضعیت نشست را بررسی کنید.':'The server denied access to this list. Check your podcast permission and session.'):errorStatus===404?(fa?'مسیر فهرست پادکست در سرور پیدا نشد؛ وضعیت و نسخهٔ بک‌اند را بررسی کنید.':'Podcast list endpoint not found. Check the backend and its version.'):errorStatus!==null&&errorStatus>=500?(fa?'سرور هنگام دریافت فهرست با خطا مواجه شد.':'The server encountered an error while loading podcasts.'):(fa?'دریافت فهرست ممکن نشد؛ اتصال یا درخواست را بررسی کنید.':'Could not load podcasts. Check the connection or request.');
  const statuses:Record<Item['status'],string>=fa?{draft:'پیش‌نویس',pending:'در انتظار بررسی',changes_requested:'نیازمند اصلاح',published:'منتشرشده'}:{draft:'Draft',pending:'Awaiting review',changes_requested:'Changes requested',published:'Published'};
  return <section className="administration-card podcast-management podcast-list-page">
    <header className="podcast-hero"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name="podcast" /></span><div><h1>{fa?'مدیریت پادکست‌ها':'Podcast management'}</h1><p>{fa?'محتوای صوتی و وضعیت انتشار را یک‌جا دنبال کن.':'Follow your audio content and publication status.'}</p></div><div className="users-header__count podcast-total" aria-live="polite"><strong>{state==='ready' && Number.isSafeInteger(pages[index]?.totalPublished) && pages[index].totalPublished>=0 ? new Intl.NumberFormat(fa?'fa-IR':'en-US').format(pages[index].totalPublished) : '—'}</strong><span>{fa?'پادکست عمومی':'Published podcasts'}</span></div></header>
    <nav className="podcast-tabs" aria-label={fa?'بخش‌های پادکست':'Podcast sections'}>{visible.map(tab=><Link key={tab.id} href={tab.href} aria-current={section===tab.id?'page':undefined}>{fa?tab.fa:tab.en}</Link>)}</nav>
    <div className="podcast-section-head"><div><h2>{fa?tabs.find(t=>t.id===section)?.fa:tabs.find(t=>t.id===section)?.en}</h2><p>{section==='queue'?(fa?'فقط آثار دیگران که در انتظار بررسی‌اند.':'Only other authors’ pending submissions.'):section==='all'?(fa?'فقط نسخه‌های منتشرشده نمایش داده می‌شوند.':'Only published versions are shown.'):section==='upload'?(hideOwnerSubmissions?(fa?'پادکست خود را برای انتشار آماده کن.':'Prepare your podcast for publication.'):(fa?'نسخه‌های در حال آماده‌سازی یا بررسی خودت.':'Your drafts and submissions.')):(fa?'نسخه‌های منتشرشده متعلق به تو.':'Your published podcasts.')}</p></div></div>
    {section==='upload'&&<><PodcastUploadForm owner={staffPermissions===undefined} onSubmitted={reload} />{!hideOwnerSubmissions&&<div className="podcast-working-heading"><h2>{fa?'نسخه‌های در حال بررسی':'Your submissions'}</h2><p>{fa?'نسخه‌های در انتظار یا نیازمند اصلاح در این بخش نمایش داده می‌شوند.':'Drafts and submissions appear here.'}</p></div>}</>}
    {section==='queue'&&<div className="podcast-notice" role="status">{fa?'عملیات تأیید و رد هنوز فعال نیست.':'Review actions are not yet available.'}</div>}
    {section==='all'&&<div className="podcast-search"><input id="podcast-search" type="search" aria-label={fa?'جست‌وجوی پادکست‌ها':'Search podcasts'} maxLength={100} value={search} onChange={e=>{++request.current;setState('loading');setSearch(e.target.value)}} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'} /></div>}
    {!hideOwnerSubmissions && (state==='loading'?<div className="podcast-empty" role="status">{fa?'در حال دریافت پادکست‌ها…':'Loading podcasts…'}</div>:state==='error'?<div className="podcast-empty" role="alert">{listError}{errorStatus!==null&&errorStatus>0&&<span dir="ltr"> ({errorStatus})</span>} <button type="button" onClick={reload}>{fa?'تلاش دوباره':'Try again'}</button></div>:pages[index]?.items.length?(staffPermissions===undefined?<div className="users-list">{pages[index].items.map(item=><div key={item.id}><AccountRow name={item.title} subtitle={null} icon="podcast" label={fa?`جزئیات ${item.title}`:`Details for ${item.title}`} href={`/admin/podcasts/detail/${encodeURIComponent(item.id)}${section==='queue'||section==='upload'?'?working=1':''}`} actions={<button type="button" className="users-action users-action--delete" disabled={deleteBusy} onClick={()=>setDeleteItem(item)}>{fa?'حذف دائمی':'Delete permanently'}</button>} />{section==='queue'&&item.status==='pending'&&<AudioPlayer className="podcast-audio" preload="none" src={`/api/v1/admin/podcasts/review/${encodeURIComponent(item.id)}/audio`} label={fa?`شنیدن برای بررسی ${item.title}`:`Listen to review ${item.title}`} />}</div>)}</div>:<div className="podcast-grid">{pages[index].items.map(item=><article className="podcast-card" key={item.id}><div className="podcast-art" aria-hidden="true" style={item.status==='published'?{backgroundImage:`url(/api/v1/podcasts/${encodeURIComponent(item.id)}/cover)`,backgroundSize:'cover',backgroundPosition:'center'}:undefined}>{item.status!=='published'&&<DashboardIcon name="podcast" />}</div><div className="podcast-card__body"><span className={`podcast-status podcast-status--${item.status}`}>{statuses[item.status]}</span><h3 dir="auto">{item.title}</h3><p>{fa?'ضبط‌کننده: ':'Recorded by: '}<bdi>{item.authorName}</bdi></p>{item.status==='published'&&<AudioPlayer className="podcast-audio" preload="none" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/audio`} label={fa?`پخش ${item.title}`:`Play ${item.title}`} />}{section==='queue'&&item.status==='pending'&&<AudioPlayer className="podcast-audio" preload="none" src={`/api/v1/admin/podcasts/review/${encodeURIComponent(item.id)}/audio`} label={fa?`شنیدن برای بررسی ${item.title}`:`Listen to review ${item.title}`} />}{section==='all'&&staffPermissions.includes('podcasts:delete')&&!item.isOwn&&<button type="button" className="users-action users-action--delete" disabled={deleteBusy} onClick={()=>setDeleteItem(item)}>{fa?'حذف دائمی':'Delete permanently'}</button>}{item.feedback&&<div className="podcast-feedback"><strong>{fa?'پیام بررسی':'Review feedback'}</strong><p dir="auto">{item.feedback}</p></div>}</div></article>)}</div>):<div className="podcast-empty"><span className="podcast-empty__icon" aria-hidden="true"><DashboardIcon name="podcast" /></span><strong>{query?(fa?'پادکستی پیدا نشد':'No podcasts found'):(fa?'هنوز پادکستی اینجا نیست':'No podcasts here yet')}</strong><p>{query?(fa?'عبارت جست‌وجو را تغییر بده.':'Try another search term.'):(fa?'وقتی محتوایی در این بخش باشد، اینجا نمایش داده می‌شود.':'Content in this section will appear here.')}</p></div>)}
    {deleteError&&<p role="alert" className="administration-message">{deleteError}</p>}
    {deleteItem&&<PodcastDeleteDialog title={deleteItem.title} busy={deleteBusy} onCancel={()=>setDeleteItem(null)} onConfirm={()=>void removePodcast()} />}
    {!hideOwnerSubmissions&&state==='ready'&&pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={nextBusy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی پادکست‌ها':'Podcast pagination'} className="users-pagination" />}
  </section>;
}
