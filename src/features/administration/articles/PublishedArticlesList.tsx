'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {AuthApiError} from '@/features/auth/auth-api';
import {adminGet} from '../admin-api';
import {AdminContentSearch} from '../AdminContentSearch';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {AccountRow} from '../AccountRow';
import {ArticleReviewDialog} from './ArticleReviewDialog';

type Item={id:string;title:string;authorName:string;isOwn:boolean;isEdit?:boolean};
type Page={items:Item[];nextCursor:string|null;totalPublished?:number;totalQueue?:number};
export function PublishedArticlesList({section,onCount}:{section:'all'|'mine'|'queue'|'my-queue';onCount:(count:number|null)=>void}) {
 const {language}=useLocale(),fa=language==='fa';
 const [reviewId,setReviewId]=useState<string|null>(null);
 const [search,setSearch]=useState(''),[pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0);
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading'),[status,setStatus]=useState<number|null>(null),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const sequence=useRef(0),query=section==='all'?search.trim():'';
 const endpoint=useCallback((cursor?:string)=>{const p=new URLSearchParams();if(query)p.set('q',query);if(cursor)p.set('after',cursor);const suffix=p.toString();return `${section==='queue'?'articles/queue':section==='my-queue'?'articles/my-queue':`articles/list/${section}`}${suffix?`?${suffix}`:''}`},[query,section]);
 useEffect(()=>{
  const requestRef=sequence;const token=++requestRef.current;
  const load=()=>{void adminGet<Page>(endpoint()).then(data=>{if(token!==requestRef.current)return;setPages([data]);setIndex(0);setState('ready');setStatus(null);onCount(typeof data.totalPublished==='number'&&Number.isSafeInteger(data.totalPublished)&&data.totalPublished>=0?data.totalPublished:null)}).catch((error:unknown)=>{if(token!==requestRef.current)return;setState('error');setStatus(error instanceof AuthApiError?error.status:null);onCount(null)})};
  const timer=search?window.setTimeout(load,500):undefined;if(timer===undefined)load();
  return()=>{if(timer!==undefined)window.clearTimeout(timer);if(requestRef.current===token)++requestRef.current};
 },[endpoint,onCount,retry,search]);
 function changeSearch(value:string){++sequence.current;setSearch(value);setState('loading');setBusy(false);setPages([]);setIndex(0)}
 async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}const token=sequence.current;setBusy(true);try{const page=await adminGet<Page>(endpoint(cursor));if(token!==sequence.current)return;setPages(old=>[...old,page]);setIndex(old=>old+1)}catch(error){if(token===sequence.current){setState('error');setStatus(error instanceof AuthApiError?error.status:null)}}finally{if(token===sequence.current)setBusy(false)}}
 const message=status===401?(fa?'نشست شما منقضی شده است؛ دوباره وارد شوید.':'Your session has expired; please sign in again.'):status===403?(fa?'مجوز مشاهده این فهرست تأیید نشد.':'You do not have access to this list.'):(fa?'دریافت فهرست مقاله‌ها ممکن نشد؛ اتصال و سرور را بررسی کن.':'Could not load articles; check your connection and server.');
 return <>
  {section==='all'&&<AdminContentSearch id="article-search" label={fa?'جست‌وجوی مقاله‌ها':'Search articles'} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'} value={search} onChange={changeSearch} />}
  {section==='my-queue'&&<p className="podcast-notice">{fa?'درخواست‌هایی که نویسنده یا ارسال‌کنندهٔ آن‌ها هستی نمایش داده می‌شوند؛ بررسی درخواست خودت مجاز نیست.':'Submissions you authored or submitted appear here; you cannot review your own submission.'}</p>}
  {section==='queue'&&<p className="podcast-notice">{fa?'فقط درخواست‌های دیگران که مجاز به بررسی آن‌ها هستی نمایش داده می‌شوند.':'Only submissions you can review are shown.'}</p>}
  {state==='loading'?<div className="admin-content-empty" role="status">{fa?'در حال دریافت مقاله‌ها…':'Loading articles…'}</div>:state==='error'?<div className="admin-content-empty" role="alert">{message} <button type="button" onClick={()=>{setState('loading');setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Try again'}</button></div>:pages[index]?.items.length?<><div className="users-list">{pages[index].items.map(item=><AccountRow key={item.id} name={item.title} subtitle={<small>{fa?'نویسنده: ':'Author: '}<bdi>{item.authorName}</bdi> · {section==='queue'||section==='my-queue'?(fa?'در انتظار بررسی':'Awaiting review'):(fa?'منتشرشده':'Published')}{(section==='queue'||section==='my-queue')&&item.isEdit&&<> · {fa?'درخواست ویرایش':'Edit request'}</>}</small>} icon="article" label={fa?`مقاله ${item.title}`:`Article ${item.title}`} onSelect={section==='queue'?()=>setReviewId(item.id):undefined} />)}</div><p className="podcast-upload-hint">{section==='queue'?(fa?'برای بررسی، مقاله را انتخاب کن.':'Select an article to review.'):section==='my-queue'?(fa?'درخواست تا زمان بررسی قابل ویرایش نیست.':'Your request cannot be edited while awaiting review.'):(fa?'صفحه جزئیات مقاله هنوز آماده نیست.':'Article details are not available yet.')}</p></>:<AdminContentEmpty icon="article" title={query?(fa?'مقاله‌ای پیدا نشد':'No articles found'):(fa?'هنوز مقاله‌ای اینجا نیست':'No articles here yet')} description={query?(fa?'عبارت جست‌وجو را تغییر بده.':'Try another search term.'):(fa?'وقتی مقاله‌ای در این بخش باشد، اینجا نمایش داده می‌شود.':'Articles will appear here when available.')} />}
  {reviewId&&<ArticleReviewDialog id={reviewId} fa={fa} onClose={()=>setReviewId(null)} onComplete={()=>{setReviewId(null);setState('loading');setRetry(n=>n+1)}}/>}
  {state==='ready'&&pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی مقاله‌ها':'Article pagination'} className="users-pagination" />}
 </>;
}
