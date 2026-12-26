'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';
export function PodcastRejectDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:(reason:string)=>void}) {
 const {language}=useLocale(),fa=language==='fa';const [reason,setReason]=useState('');const ref=useRef<HTMLDialogElement>(null),input=useRef<HTMLTextAreaElement>(null);const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
 return <dialog ref={ref} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="podcast-reject-title" onCancel={e=>{e.preventDefault();if(!busy)onCancel()}}><h3 id="podcast-reject-title">{fa?'رد پادکست':'Reject podcast'}</h3><p>{fa?'دلیل رد به نویسنده ارسال می‌شود. نسخهٔ ارسالی و فایل‌های اختصاصی آن حذف می‌شوند. اگر در حال رد تغییرات هستید، نسخهٔ منتشرشدهٔ قبلی باقی می‌ماند.':'The reason is sent to the author. The submitted revision and its exclusive files will be removed. If you are rejecting changes, the previously published version will remain.'}</p><label htmlFor="podcast-reject-reason">{fa?'دلیل رد':'Reason for rejection'}</label><textarea id="podcast-reject-reason" ref={input} value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000} disabled={busy} /><div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={busy||!reason.trim()} onClick={()=>onConfirm(reason.trim())}>{fa?'رد پادکست':'Reject podcast'}</button></div></dialog>;
}
