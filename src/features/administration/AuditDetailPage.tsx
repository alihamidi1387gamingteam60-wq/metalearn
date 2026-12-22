'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { accessGet } from './access-api';
import { labelPermission } from './AdminDetailPage';
import { auditDate, auditTitle, type AuditDetail } from './audit-format';

function Changes({changes, fa}:{changes:unknown;fa:boolean}) {
  if (!changes || typeof changes!=='object' || Array.isArray(changes)) return <pre dir="ltr">{JSON.stringify(changes,null,2)}</pre>;
  const data=changes as Record<string,unknown>;
  const permissionList=(value:unknown) => Array.isArray(value) && value.every(item=>typeof item==='string');
  const known = Object.keys(data).every(key=>['before','after','permissions','from','to'].includes(key));
  if (!known || Object.entries(data).some(([key,value])=>['before','after','permissions'].includes(key)?!permissionList(value):typeof value!=='string')) return <pre dir="ltr">{JSON.stringify(changes,null,2)}</pre>;
  const fields:[string,string,string][]=[['permissions','مجوزهای انتصاب','Appointment permissions'],['before','مجوزهای قبل','Previous permissions'],['after','مجوزهای بعد','New permissions'],['from','وضعیت قبلی','Previous status'],['to','وضعیت جدید','New status']];
  const status=(value:string) => fa ? ({active:'فعال',suspended:'غیرفعال'} as Record<string,string>)[value]??value : value;
  return <div className="audit-changes">{fields.filter(([key])=>key in data).map(([key,titleFa,titleEn])=><div key={key}><strong>{fa?titleFa:titleEn}</strong>{Array.isArray(data[key]) ? (data[key] as string[]).length ? <ul>{(data[key] as string[]).map(p=><li key={p}>{fa?labelPermission(p):p}</li>)}</ul> : <p>{fa?'هیچ مجوزی':'No permissions'}</p> : <p>{status(String(data[key]))}</p>}</div>)}</div>;
}
export function AuditDetailPage({id}:{id:string}) {
  const {language}=useLocale(),fa=language==='fa';
  const [event,setEvent]=useState<AuditDetail|null>(null),[state,setState]=useState<'loading'|'error'|'missing'|'ready'>('loading'),[retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;accessGet<{data:AuditDetail}>(`audit/${encodeURIComponent(id)}`).then(result=>{if(active){setEvent(result.data);setState('ready')}}).catch(error=>{if(active)setState(error instanceof AuthApiError&&error.status===404?'missing':'error')});return()=>{active=false}},[id,retry]);
  return <div className="administration"><section className="administration-card admin-card-rings">
    <div className="admin-permission-head"><h2>{fa?'جزئیات گزارش':'Report details'}</h2><Link href="/admin/audit" className="admin-detail-back">{fa?'بازگشت به گزارش‌ها':'Back to reports'}</Link></div>
    {state!=='ready'||!event ? <div className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت گزارش…':'Loading report…'):state==='missing'?(fa?'گزارش پیدا نشد.':'Report not found.'):<>{fa?'دریافت گزارش ممکن نشد.':'Could not load report.'} <button onClick={()=>{setState('loading');setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Retry'}</button></>}</div> : <>
      <h3>{auditTitle(event.action,fa)}</h3><p className="audit-description" dir="auto">{fa ? `${event.actorName} عملیات «${auditTitle(event.action,true)}» را برای ${event.targetName} انجام داد.` : `${event.actorName} performed “${auditTitle(event.action,false)}” for ${event.targetName}.`}</p>
      <dl className="audit-meta"><div><dt>{fa?'انجام‌دهنده':'Performed by'}</dt><dd dir="auto">{event.actorName}</dd><dd dir="ltr">{event.actorId}</dd></div><div><dt>{fa?'کاربر هدف':'Target user'}</dt><dd dir="auto">{event.targetName}</dd><dd dir="ltr">{event.targetId}</dd></div><div><dt>{fa?'زمان':'Date and time'}</dt><dd>{auditDate(event.createdAt,fa)}</dd></div><div><dt>{fa?'دلیل':'Reason'}</dt><dd dir="auto">{event.reason || (fa?'دلیلی ثبت نشده است.':'No reason recorded.')}</dd></div></dl>
      <p className="administration-muted">{fa?'نام‌ها بر اساس اطلاعات فعلی کاربران نمایش داده می‌شوند.':'Names reflect current user information.'}</p><h3>{fa?'جزئیات تغییرات':'Change details'}</h3><Changes changes={event.changes} fa={fa}/>
    </>}
  </section></div>;
}
