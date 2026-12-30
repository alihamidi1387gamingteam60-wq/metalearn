'use client';
import {useEffect,useState} from 'react';
import {adminGet} from '../admin-api';
import {AccountRow} from '../AccountRow';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {ArticleDraftLoader} from './ArticleDraftLoader';

type Page={items:{id:string;title:string;status:'draft'|'changes_requested'}[];nextCursor:string|null};
export function ArticleDrafts({fa,owner}:{fa:boolean;owner:boolean}) {
 const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(true),[error,setError]=useState(false),[refresh,setRefresh]=useState(0),[selected,setSelected]=useState<string|null>(null);
 useEffect(()=>{let live=true;void adminGet<Page>('articles/drafts').then(data=>{if(live){setPages([data]);setIndex(0)}}).catch(()=>{if(live)setError(true)}).finally(()=>{if(live)setBusy(false)});return()=>{live=false}},[refresh]);
 async function next(){if(busy)return;if(pages[index+1]){setIndex(index+1);return}const cursor=pages[index]?.nextCursor;if(!cursor)return;setBusy(true);try{const page=await adminGet<Page>(`articles/drafts?after=${encodeURIComponent(cursor)}`);setPages(old=>[...old,page]);setIndex(i=>i+1)}catch{setError(true)}finally{setBusy(false)}}
 if(selected)return <><button type="button" className="article-drafts__back" onClick={()=>{setSelected(null);setBusy(true);setError(false);setRefresh(n=>n+1)}}>{fa?'بازگشت به پیش‌نویس‌ها':'Back to drafts'}</button><ArticleDraftLoader id={selected} owner={owner}/></>;
 return <>{error&&<AdminContentEmpty icon="article" title={fa?'دریافت پیش‌نویس‌ها ممکن نشد':'Drafts unavailable'} description={fa?'اتصال یا مجوز را بررسی کن.':'Check your connection or permissions.'} retryLabel={fa?'تلاش دوباره':'Try again'} onRetry={()=>{setBusy(true);setError(false);setRefresh(n=>n+1)}}/>}
 {busy&&!pages.length?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:pages[index]?.items.length?<div className="users-list article-drafts-list" dir={fa?'rtl':'ltr'}>{pages[index].items.map(item=><AccountRow key={item.id} name={item.title|| (fa?'پیش‌نویس بدون عنوان':'Untitled draft')} icon="article" label={fa?'ادامهٔ ویرایش مقاله':'Continue editing article'} onSelect={()=>setSelected(item.id)} subtitle={<small>{item.status==='draft'?(fa?'پیش‌نویس':'Draft'):(fa?'نیازمند اصلاح':'Changes requested')}</small>}/>)}</div>:!error&&<AdminContentEmpty icon="article" title={fa?'هنوز پیش‌نویسی اینجا نیست':'No drafts yet'} description={fa?'پیش‌نویس‌ها و مقاله‌های نیازمند اصلاح اینجا نمایش داده می‌شوند.':'Drafts and articles requiring changes will appear here.'}/>}
 {pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی پیش‌نویس‌ها':'Draft pagination'} className="users-pagination"/>}</>;
}
