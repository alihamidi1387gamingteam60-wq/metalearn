'use client';
import {guardedReplace} from '@/lib/navigation/guarded-navigation';
import { useState, type FormEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';

export function GoogleCompleteForm() {
  const { language } = useLocale();
  const router = useRouter();
  const { setAuthenticatedUser } = useAuthUI();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted || busy) return;
    setBusy(true); setError(null);
    try { await authPost('google/complete', { termsAccepted: accepted }); try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* The issued session can be hydrated later. */ } showToast({ fa: 'ثبت‌نام تکمیل شد.', en: 'Registration completed.' }, 'success'); guardedReplace(router,'/'); router.refresh(); }
    catch (failure) {
      const suspended = failure instanceof AuthApiError && failure.code === 'ACCOUNT_SUSPENDED';
      const message = suspended
        ? (language === 'fa' ? 'حساب شما غیرفعال است؛ با پشتیبانی تماس بگیرید.' : 'Your account is suspended; please contact support.')
        : (language === 'fa' ? 'تکمیل ثبت‌نام ممکن نشد. اگر حساب ساخته شده، ورود با گوگل را امتحان کنید.' : 'Registration could not be completed. If the account was created, try signing in with Google.');
      const diagnostic = process.env.NODE_ENV !== 'production' && failure instanceof AuthApiError
        ? ` (${failure.stage === 'csrf' ? 'csrf' : failure.stage === 'request' ? 'request' : 'unknown'} / ${Number.isInteger(failure.status) && failure.status >= 0 && failure.status <= 599 ? failure.status : 0}${failure.stage === 'request' && ['INVALID_FLOW', 'BAD_REQUEST', 'FORBIDDEN', 'INTERNAL_ERROR', 'ACCOUNT_SUSPENDED'].includes(failure.code ?? '') ? ` / ${failure.code}` : ''})`
        : '';
      setError(message + diagnostic); setBusy(false); showToast({ fa: 'تکمیل ثبت‌نام ممکن نشد.', en: 'Registration could not be completed.' }, 'error');
    }
  }
  return <>
    <header className="auth-header"><h1 className="auth-title">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</h1><p className="auth-subtitle">{language === 'fa' ? 'برای ساخت حساب با گوگل، شرایط سایت را بخوانید و بپذیرید.' : 'To create your account with Google, read and accept the terms.'}</p></header>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-checkbox"><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} required disabled={busy} /><span>{language === 'fa' ? 'شرایط و قوانین را می‌پذیرم.' : 'I accept the terms.'}</span></label>
      {error && <p className="auth-field__error" role="alert">{error}</p>}
      <button className="auth-submit" disabled={!accepted || busy} type="submit">{language === 'fa' ? 'تکمیل ثبت‌نام' : 'Complete registration'}</button>
      <Link className="auth-secondary" href="/login">{language === 'fa' ? 'انصراف و بازگشت' : 'Cancel and go back'}</Link>
    </form>
  </>;
}
