'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuthApiError } from '@/features/auth/auth-api';
import { useLocale } from '@/hooks/use-locale';
import { accessGet } from './access-api';
import { labelPermission } from './permission-labels';
import { auditDate, auditTitle, type AuditDetail } from './audit-format';

function Changes({changes, fa}:{changes:unknown;fa:boolean}) {
  if (!changes || typeof changes!=='object' || Array.isArray(changes)) return <pre dir="ltr">{JSON.stringify(changes,null,2)}</pre>;
  const data=changes as Record<string,unknown>;
  if (!Object.keys(data).length) return <p className="administration-muted">{fa?'جزئیات بیشتری ثبت نشده است.':'No additional details recorded.'}</p>;
  const permissionList=(value:unknown):value is string[] => Array.isArray(value) && value.every(item=>typeof item==='string');
  const known = Object.keys(data).every(key=>['before','after','permissions','from','to'].includes(key));
  if (!known || Object.entries(data).some(([key,value])=>['before','after','permissions'].includes(key)?!permissionList(value):typeof value!=='string') || ('before' in data)!==('after' in data)) return <pre dir="ltr">{JSON.stringify(changes,null,2)}</pre>;
  const before=permissionList(data.before)?data.before:null, after=permissionList(data.after)?data.after:null;
  const added=before&&after?after.filter(permission=>!before.includes(permission)):[];
  const removed=before&&after?before.filter(permission=>!after.includes(permission)):[];
  const fields:{key:string;title:string;value:string[]|string}[]=[];
  if (permissionList(data.permissions)) fields.push({key:'permissions',title:fa?'مجوزهای انتصاب':'Appointment permissions',value:data.permissions});
  if (added.length) fields.push({key:'added',title:fa?'مجوزهای اضافه‌شده':'Added permissions',value:added});
  if (removed.length) fields.push({key:'removed',title:fa?'مجوزهای حذف‌شده':'Removed permissions',value:removed});
  if (before&&after&&!added.length&&!removed.length) fields.push({key:'unchanged',title:fa?'تغییر مجوزها':'Permission changes',value:fa?'مجوزی تغییر نکرده است.':'No permissions changed.'});
  const status=(value:string) => fa ? ({active:'فعال',suspended:'غیرفعال'} as Record<string,string>)[value]??value : value;
  if (typeof data.from==='string') fields.push({key:'from',title:fa?'وضعیت قبلی':'Previous status',value:status(data.from)});
  if (typeof data.to==='string') fields.push({key:'to',title:fa?'وضعیت جدید':'New status',value:status(data.to)});
  return <div className="audit-changes">{fields.map(field=><div key={field.key}><strong>{field.title}</strong>{Array.isArray(field.value) ? field.value.length ? <ul>{field.value.map(p=><li key={p}>{fa?labelPermission(p):p}</li>)}</ul> : <p>{fa?'هیچ مجوزی':'No permissions'}</p> : <p>{field.value}</p>}</div>)}</div>;
}
export function AuditDetailPage({id,staff=false}:{id:string;staff?:boolean}) {
  const {language}=useLocale(),fa=language==='fa';
  const [event,setEvent]=useState<AuditDetail|null>(null),[state,setState]=useState<'loading'|'error'|'missing'|'ready'>('loading'),[retry,setRetry]=useState(0);
  useEffect(()=>{let active=true;accessGet<{data:AuditDetail}>(`${staff ? 'staff/' : ''}audit/${encodeURIComponent(id)}`).then(result=>{if(active){setEvent(result.data);setState('ready')}}).catch(error=>{if(active)setState(error instanceof AuthApiError&&error.status===404?'missing':'error')});return()=>{active=false}},[id,retry,staff]);
  return <div className="administration"><section className="administration-card admin-card-rings audit-detail" dir={fa?'rtl':'ltr'}>
    <div className="admin-permission-head"><h2>{fa?'جزئیات گزارش':'Report details'}{state==='ready' && event && <> <span aria-hidden="true">-</span> {auditTitle(event.action,fa)}</>}</h2><Link href="/admin/audit" className="admin-detail-back">{fa?'بازگشت به گزارش‌ها':'Back to reports'}</Link></div>
    {state!=='ready'||!event ? <div className="administration-state" role={state==='loading'?'status':'alert'}>{state==='loading'?(fa?'در حال دریافت گزارش…':'Loading report…'):state==='missing'?(fa?'گزارش پیدا نشد.':'Report not found.'):<>{fa?'دریافت گزارش ممکن نشد.':'Could not load report.'} <button onClick={()=>{setState('loading');setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Retry'}</button></>}</div> : <>
      <p className="audit-description"><bdi dir="auto">{event.actorName}</bdi>{fa ? <> عملیات «{auditTitle(event.action,true)}» را برای <bdi dir="auto">{event.targetName}</bdi> انجام داد.</> : <> performed “{auditTitle(event.action,false)}” for <bdi dir="auto">{event.targetName}</bdi>.</>}</p>
      <dl className="audit-meta"><div><dt>{fa?'انجام‌دهنده':'Performed by'}</dt><dd dir="auto">{event.actorName}</dd><dd dir="ltr">{event.actorId}</dd></div><div><dt>{fa?'کاربر هدف':'Target user'}</dt><dd dir="auto">{event.targetName}</dd><dd dir="ltr">{event.targetId}</dd></div><div><dt>{fa?'زمان':'Date and time'}</dt><dd><bdi dir={fa?'rtl':'ltr'}>{auditDate(event.createdAt,fa)}</bdi></dd></div><div><dt>{fa?'دلیل':'Reason'}</dt><dd dir="auto">{event.reason || (fa?'دلیلی ثبت نشده است.':'No reason recorded.')}</dd></div></dl>
      <p className="administration-muted">{fa?'نام‌ها بر اساس اطلاعات فعلی کاربران نمایش داده می‌شوند.':'Names reflect current user information.'}</p><h3 className="audit-changes-heading">{fa?'جزئیات تغییرات':'Change details'}</h3><Changes changes={event.changes} fa={fa}/>
    </>}
  </section></div>;
}
