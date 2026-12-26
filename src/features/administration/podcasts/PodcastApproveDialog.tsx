'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';

export function PodcastApproveDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';const [value,setValue]=useState('');
  const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
  useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={dialog} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="podcast-approve-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
    <h3 id="podcast-approve-title">{fa?'تأیید و انتشار پادکست':'Approve and publish podcast'}</h3>
    <p>{fa?'این نسخه پس از تأیید منتشر می‌شود و از لیست انتظار خارج خواهد شد.':'This revision will be published and removed from the review queue.'}</p>
    <p>{fa?'برای ادامه بنویس:':'Type to continue:'} <strong>تایید</strong></p>
    <input ref={input} value={value} onChange={event=>setValue(event.target.value)} disabled={busy} aria-label={fa?'عبارت تأیید':'Confirmation phrase'} />
    <div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={busy||value!=='تایید'} onClick={onConfirm}>{fa?'تأیید و انتشار':'Approve and publish'}</button></div>
  </dialog>;
}
