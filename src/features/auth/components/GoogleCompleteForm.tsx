'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale } from '@/hooks/use-locale';
import { authPost } from '@/features/auth/auth-api';

export function GoogleCompleteForm() {
  const { language } = useLocale();
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const version = process.env.NEXT_PUBLIC_TERMS_VERSION ?? '';
  const url = process.env.NEXT_PUBLIC_TERMS_URL ?? '';
  const ready = /^[A-Za-z0-9._-]{1,64}$/.test(version) && (/^\/(?!\/)/.test(url) || /^https:\/\//.test(url));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted || !ready || busy) return;
    setBusy(true); setError(false);
    try { await authPost('google/complete', { termsAccepted: true, termsVersion: version }); router.push('/'); router.refresh(); }
    catch { setError(true); setBusy(false); }
  }
  return <>
    <header className="auth-header"><h1 className="auth-title">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</h1><p className="auth-subtitle">{language === 'fa' ? 'برای ساخت حساب با گوگل، شرایط سایت را بخوانید و بپذیرید.' : 'To create your account with Google, read and accept the terms.'}</p></header>
    <form className="auth-form" onSubmit={submit}>
      {ready ? <label className="auth-checkbox"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} required disabled={busy} /><span>{language === 'fa' ? 'شرایط و قوانین را می‌پذیرم.' : 'I accept the terms.'} <a href={url} target="_blank" rel="noopener noreferrer">{language === 'fa' ? 'مشاهده قوانین' : 'View terms'}</a></span></label> : <p role="alert">{language === 'fa' ? 'ثبت‌نام تا انتشار قوانین سایت در دسترس نیست.' : 'Registration is unavailable until terms are published.'}</p>}
      {error && <p className="auth-field__error" role="alert">{language === 'fa' ? 'تکمیل ثبت‌نام ممکن نشد. ممکن است زمان درخواست تمام شده باشد؛ دوباره با گوگل شروع کنید.' : 'Registration could not be completed. The request may have expired; start again with Google.'}</p>}
      <button className="auth-submit" disabled={!ready || !accepted || busy} type="submit">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</button>
      <Link className="auth-secondary" href="/login">{language === 'fa' ? 'انصراف و بازگشت' : 'Cancel and go back'}</Link>
    </form>
  </>;
}
