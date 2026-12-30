'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';

type Actions={busy:boolean;onCancel:()=>void};
type Labels={cancel:string;title:string;description:string;confirm:string};

/** Presentation and interaction only; callers supply domain-specific text and actions. */
export function AdminApproveDialog({busy,onCancel,onConfirm,labels}:{busy:boolean;onCancel:()=>void;onConfirm:()=>void;labels:Labels & {prompt:string;inputLabel:string;phrase:string}}) {
  const [value,setValue]=useState('');
  const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),titleId=useId();
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
  useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={dialog} {...backdrop} className="users-confirm administration-confirm" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
    <h3 id={titleId}>{labels.title}</h3><p>{labels.description}</p><p>{labels.prompt} <strong>{labels.phrase}</strong></p>
    <input ref={input} value={value} onChange={event=>setValue(event.target.value)} disabled={busy} aria-label={labels.inputLabel} />
    <div><button type="button" disabled={busy} onClick={onCancel}>{labels.cancel}</button><button type="button" disabled={busy||value!==labels.phrase} onClick={onConfirm}>{labels.confirm}</button></div>
  </dialog>;
}

export function AdminRejectDialog({busy,onCancel,onConfirm,labels}:Actions & {onConfirm:(reason:string,phrase:string)=>void;labels:Labels & {reason:string;prompt:string;inputLabel:string;phrase:string}}) {
  const [reason,setReason]=useState(''),[phrase,setPhrase]=useState('');
  const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLTextAreaElement>(null),titleId=useId(),reasonId=useId();
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
  useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={dialog} {...backdrop} className="users-confirm administration-confirm" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
    <h3 id={titleId}>{labels.title}</h3><p>{labels.description}</p><label htmlFor={reasonId}>{labels.reason}</label>
    <textarea id={reasonId} ref={input} value={reason} onChange={event=>setReason(event.target.value)} maxLength={1000} disabled={busy} />
    <p>{labels.prompt} <strong>{labels.phrase}</strong></p><input value={phrase} onChange={event=>setPhrase(event.target.value)} disabled={busy} aria-label={labels.inputLabel} />
    <div><button type="button" disabled={busy} onClick={onCancel}>{labels.cancel}</button><button type="button" disabled={busy||!reason.trim()||phrase!==labels.phrase} onClick={()=>onConfirm(reason.trim(),phrase)}>{labels.confirm}</button></div>
  </dialog>;
}
