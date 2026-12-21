'use client';
import { useState, type FormEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { authPost, currentUser } from '@/features/auth/auth-api';

export function GoogleCompleteForm() {
  const { language } = useLocale();
  const router = useRouter();
  const { setAuthenticatedUser } = useAuthUI();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted || busy) return;
    setBusy(true); setError(false);
    try { await authPost('google/complete', { termsAccepted: accepted }); try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* The issued session can be hydrated later. */ } showToast(language === 'fa' ? 'ثبت‌نام تکمیل شد.' : 'Registration completed.', 'success'); router.replace('/'); router.refresh(); }
    catch { setError(true); setBusy(false); showToast(language === 'fa' ? 'تکمیل ثبت‌نام ممکن نشد.' : 'Registration could not be completed.', 'error'); }
  }
  return <>
    <header className="auth-header"><h1 className="auth-title">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</h1><p className="auth-subtitle">{language === 'fa' ? 'برای ساخت حساب با گوگل، شرایط سایت را بخوانید و بپذیرید.' : 'To create your account with Google, read and accept the terms.'}</p></header>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-checkbox"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} required disabled={busy} /><span>{language === 'fa' ? 'شرایط و قوانین را می‌پذیرم.' : 'I accept the terms.'}</span></label>
      {error && <p className="auth-field__error" role="alert">{language === 'fa' ? 'تکمیل ثبت‌نام ممکن نشد. ممکن است زمان درخواست تمام شده باشد؛ دوباره با گوگل شروع کنید.' : 'Registration could not be completed. The request may have expired; start again with Google.'}</p>}
      <button className="auth-submit" disabled={!accepted || busy} type="submit">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</button>
      <Link className="auth-secondary" href="/login">{language === 'fa' ? 'انصراف و بازگشت' : 'Cancel and go back'}</Link>
    </form>
  </>;
}
