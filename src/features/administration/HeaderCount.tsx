'use client';
import { useEffect, useState } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { adminGet } from './admin-api';
import { accessGet } from './access-api';

type CountKind = 'users' | 'admins' | 'audit';
const labels: Record<CountKind, {fa:string; en:string}> = {
  users:{fa:'کل کاربران',en:'Total users'},
  admins:{fa:'کل ادمین‌ها',en:'Total administrators'},
  audit:{fa:'کل گزارش‌ها',en:'Total reports'}
};
/** Counts are scoped on the server to the same records visible in the respective list. */
export function HeaderCount({kind,staff,revision=0}:{kind:CountKind;staff:boolean;revision?:number}) {
  const {language}=useLocale(); const fa=language==='fa';
  const key=`${staff?'staff/':''}${kind}:${revision}`;
  const [result,setResult]=useState<{key:string; total:number}|null>(null);
  const total=result?.key===key?result.total:null;
  useEffect(()=>{
    let active=true;
    const path=`${staff?'staff/':''}${kind}/count`;
    const request=kind==='users' ? adminGet<{total:number}>(path) : accessGet<{data:{total:number}}>(path).then(result=>result.data);
    void request.then(result=>{if(active && Number.isSafeInteger(result.total) && result.total>=0)setResult({key,total:result.total});}).catch(()=>{if(active)setResult(null)});
    return ()=>{active=false};
  },[kind,staff,revision,key]);
  return <div className="users-header__count" aria-live="polite"><strong>{total===null?'—':new Intl.NumberFormat(fa?'fa-IR':'en-US').format(total)}</strong><span>{staff && kind==='users' ? (fa?'کاربران قابل مشاهده':'Visible users') : staff && kind==='admins' ? (fa?'سایر ادمین‌ها':'Other admins') : fa?labels[kind].fa:labels[kind].en}</span></div>;
}
