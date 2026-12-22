'use client';
import { useEffect, useRef, useState } from 'react';
import { useBackdropDismiss } from '@/hooks/use-backdrop-dismiss';
import { useLocale } from '@/hooks/use-locale';

/** Confirmation for privileged changes; backdrop and Escape always cancel, never confirm. */
export function ConfirmUserAction({ name, message, onCancel, onConfirm }: { name:string; message:string; onCancel:()=>void; onConfirm:()=>void }) {
  const {language}=useLocale(); const fa=language==='fa';
  const [value,setValue]=useState('');
  const dialog=useRef<HTMLDialogElement>(null); const input=useRef<HTMLInputElement>(null);
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel);
  useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();input.current?.focus();return()=>{if(element.open)element.close()}},[]);
  return <dialog {...backdrop} ref={dialog} className="users-confirm administration-confirm" aria-labelledby="administration-confirm-title" onCancel={event=>{event.preventDefault();onCancel()}}>
    <h3 id="administration-confirm-title">{fa?'تأیید عملیات':'Confirm action'}</h3>
    <p>{message}</p><p>{fa?'برای تأیید نام کاربر را وارد کن:':'Type the user name to confirm:'} <strong dir="auto">{name}</strong></p>
    <input ref={input} aria-label={fa?'نام کاربر':'User name'} value={value} onChange={event=>setValue(event.target.value)} />
    <div><button type="button" onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={value!==name} onClick={onConfirm}>{fa?'تأیید':'Confirm'}</button></div>
  </dialog>;
}
