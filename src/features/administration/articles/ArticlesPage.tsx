'use client';

import {useEffect,useState} from 'react';
import {adminGet} from '../admin-api';
import {useLocale} from '@/hooks/use-locale';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {AdminContentHeader} from '../AdminContentHeader';
import {AdminContentTabs} from '../AdminContentTabs';
import {AdminQueueBadge} from '../AdminQueueBadge';
import {PublishedArticlesList} from './PublishedArticlesList';
import {ArticleCreateForm} from './ArticleCreateForm';
import {ArticleDrafts} from './ArticleDrafts';
import './article-create.css';

export type ArticleSection = 'all' | 'mine' | 'upload' | 'queue';
const tabs: {id:ArticleSection; fa:string; en:string; href:string}[] = [
  {id:'all',fa:'همه مقاله‌ها',en:'All articles',href:'/admin/articles'},
  {id:'mine',fa:'مقاله‌های من',en:'My articles',href:'/admin/articles/mine'},
  {id:'upload',fa:'آپلود مقاله',en:'Upload article',href:'/admin/articles/upload'},
  {id:'queue',fa:'لیست انتظار',en:'Review queue',href:'/admin/articles/queue'}
];

/** Article management sections share the administration shell. */
export function ArticlesPage({section,staffPermissions,initialMineView='published'}:{section:ArticleSection;staffPermissions?:string[];initialMineView?:'published'|'pending'}) {
  const has=(p:string)=>staffPermissions===undefined||staffPermissions.includes(p);
  const hasArticleAccess=['articles:update','articles:approve','articles:edit-others','articles:delete'].some(has);
  const visible=tabs.filter(t=>t.id==='mine'?hasArticleAccess:(t.id==='all'?(has('articles:update')||has('articles:edit-others')||has('articles:delete')):has(t.id==='queue'?'articles:approve':'articles:update')));
  const {language}=useLocale(), fa=language==='fa';
  const [count,setCount]=useState<number|null>(null),[countRevision,setCountRevision]=useState(0);
  useEffect(()=>{let active=true;void adminGet<{total:number}>('articles/stats').then(data=>{if(active)setCount(Number.isSafeInteger(data.total)&&data.total>=0?data.total:null)}).catch(()=>{if(active)setCount(null)});return()=>{active=false}},[countRevision]);
  const canReview=has('articles:approve');
  const [queueCount,setQueueCount]=useState<number|null>(null);
  useEffect(()=>{
    if(!canReview)return;
    let active=true,sequence=0;
    const refresh=()=>{const current=++sequence;void adminGet<{count:number}>('articles/queue/count').then(result=>{if(active&&current===sequence)setQueueCount(Number.isSafeInteger(result.count)&&result.count>=0?result.count:null)}).catch(()=>{if(active&&current===sequence)setQueueCount(null)})};
    refresh();const timer=window.setInterval(refresh,30000);window.addEventListener('focus',refresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[canReview,countRevision]);
  const [mineView,setMineView]=useState<'published'|'pending'|'drafts'>(initialMineView);
  const active=tabs.find(tab=>tab.id===section)!;
  const description=section==='all'
    ? (fa?'فقط نسخه‌های منتشرشده نمایش داده می‌شوند.':'Only published versions are shown.')
    : section==='mine' ? (mineView==='drafts'?(fa?'پیش‌نویس‌ها و مقاله‌های نیازمند اصلاح.':'Your drafts and articles requiring changes.'):mineView==='pending'?(fa?'درخواست‌های تو در انتظار بررسی.':'Your submissions awaiting review.'):(fa?'نسخه‌های منتشرشده متعلق به تو.':'Your published articles.'))
    : section==='queue' ? (staffPermissions===undefined?(fa?'همه درخواست‌های در انتظار نمایش داده می‌شوند؛ بررسی درخواست خودت مجاز نیست.':'All pending submissions are shown; you cannot review your own.'):(fa?'درخواست‌های دیگران برای بررسی نمایش داده می‌شوند؛ آثار خودت در صف نیستند.':'Submissions from others are shown; your own work is excluded.'))
    : (fa?'مقاله خود را برای انتشار آماده کن.':'Prepare your article for publication.');
  const title=section==='upload' ? (fa?'بخش ثبت مقاله هنوز متصل نشده است':'Article creation is not connected yet')
    : (fa?'فهرست مقاله‌ها هنوز متصل نشده است':'Article list is not connected yet');
  return <section className="administration-card content-management admin-content-page" dir={fa?'rtl':'ltr'}>
    <AdminContentHeader icon="article" fa={fa} title={fa?'مدیریت مقاله‌ها':'Article management'} description={fa?'مقاله‌ها و وضعیت انتشار را یک‌جا دنبال کن.':'Follow your articles and publication status.'} count={count} countLabel={fa?'مقاله عمومی':'Published articles'} />
    <AdminContentTabs label={fa?'بخش‌های مقاله':'Article sections'} active={section} tabs={visible.map(tab=>({id:tab.id,href:tab.href,label:<>{fa?tab.fa:tab.en}{tab.id==='queue'&&<AdminQueueBadge count={queueCount} fa={fa} subject="article"/>}</>}))} />
    <div className="admin-content-section-head"><div><h2>{fa?active.fa:active.en}</h2><p>{description}</p></div></div>
    {section==='mine'&&<div className="article-mine-filter" role="group" aria-label={fa?'وضعیت مقاله‌های من':'My article status'}><button type="button" aria-pressed={mineView==='published'} onClick={()=>setMineView('published')}>{fa?'منتشرشده':'Published'}</button><button type="button" aria-pressed={mineView==='pending'} onClick={()=>setMineView('pending')}>{fa?'در انتظار بررسی':'Awaiting review'}</button>{<button type="button" aria-pressed={mineView==='drafts'} onClick={()=>setMineView('drafts')}>{fa?'پیش‌نویس و اصلاحات':'Drafts and changes'}</button>}</div>}
    {section==='mine'&&mineView==='drafts'?<ArticleDrafts fa={fa} owner={staffPermissions===undefined}/>:section==='all'||section==='mine'||section==='queue'?<PublishedArticlesList key={section==='mine'?mineView:section} section={section==='mine'&&mineView==='pending'?'my-queue':section} canDelete={has('articles:delete')} canEdit={has('articles:edit-others')} onDeleted={()=>setCountRevision(value=>value+1)}/>:section==='upload'?<ArticleCreateForm owner={staffPermissions===undefined} />:<AdminContentEmpty icon="article" title={title} description={fa?'پس از آماده‌شدن بخش مدیریت مقاله، اطلاعات اینجا نمایش داده می‌شود.':'Content will appear here once article management is connected.'} />}
  </section>;
}
