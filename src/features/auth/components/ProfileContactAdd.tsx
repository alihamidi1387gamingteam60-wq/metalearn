'use client';

import { useState, type FormEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { EmailContactConflict } from '@/features/auth/auth-messages';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { isValidEmail, isValidPhone, normalizePhone } from '@/features/auth/validation';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PhoneOtpStep } from './PhoneOtpStep';

export function ProfileContactAdd({ type, existingValue = '' }: { type: 'email' | 'phone'; existingValue?: string }) {
  const { language } = useLocale();
  const { setAuthenticatedUser } = useAuthUI();
  const [open, setOpen] = useState(false), [verifying, setVerifying] = useState(false), [busy, setBusy] = useState(false);
  const [value, setValue] = useState(existingValue), [submitted, setSubmitted] = useState(''), [error, setError] = useState<Localized | null>(null);
  const isEmail = type === 'email';
  const valid = isEmail ? isValidEmail(value.trim()) : isValidPhone(value);
  async function request(target: string) { await authPost('contact/start', { type, value: target }); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || !valid) return;
    const target = isEmail ? value.trim() : normalizePhone(value);
    setBusy(true); setError(null);
    try {
      await request(target); setSubmitted(target); setVerifying(true);
      showToast(isEmail ? { fa: 'درخواست کد تأیید ثبت شد. ایمیل خود را بررسی کنید.', en: 'Verification code requested. Check your email.' } : { fa: 'درخواست ثبت شد.', en: 'Request received.' }, 'info');
    } catch (failure) {
      const message = failure instanceof AuthApiError && failure.status === 403
        ? { fa: 'برای تغییر اطلاعات دوباره وارد حساب شوید.', en: 'Sign in again before changing contact details.' }
        : failure instanceof AuthApiError && failure.status === 429
          ? { fa: 'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many requests. Please try again later.' }
          : { fa: 'درخواست انجام نشد؛ دوباره تلاش کنید.', en: 'Request failed. Please try again.' };
      setError(message); showToast(message, 'error');
    } finally { setBusy(false); }
  }
  if (!open) return <button className="auth-secondary" type="button" onClick={() => setOpen(true)}>
    {isEmail ? (language === 'fa' ? 'افزودن ایمیل' : 'Add email') : (existingValue ? (language === 'fa' ? 'تأیید شماره' : 'Verify phone') : (language === 'fa' ? 'افزودن شماره همراه' : 'Add phone'))}
  </button>;
  if (verifying) return <PhoneOtpStep phone={submitted} contactType={type} onChangePhone={() => setVerifying(false)}
    onResendCode={() => request(submitted)} onVerifyCode={async code => {
      const result = await authPost<{ data?: { verified?: boolean; reason?: string } }>('contact/verify', { type, code });
      if (result.data?.verified === true) return;
      if (type === 'email' && (result.data?.reason === 'EMAIL_IN_USE' || result.data?.reason === 'EMAIL_UNAVAILABLE')) throw new EmailContactConflict(result.data.reason);
      throw new AuthApiError(0);
    }}
    onVerified={() => { setOpen(false); setVerifying(false); showToast({ fa: 'اطلاعات ارتباطی ثبت شد.', en: 'Contact verified.' }, 'success'); void currentUser().then(user => { if (user) setAuthenticatedUser(user); }).catch(() => {}); }} />;
  return <form className="auth-form" onSubmit={submit} noValidate>
    <AuthField id={`profile-add-${type}`} name={type} type={isEmail ? 'email' : 'tel'} inputMode={isEmail ? 'email' : 'tel'} dir="ltr"
      label={isEmail ? (language === 'fa' ? 'ایمیل' : 'Email') : (language === 'fa' ? 'شماره همراه' : 'Phone number')}
      value={value} onChange={next => { setValue(next); setError(null); }} icon={isEmail ? 'mail' : 'phone'} required autoComplete={isEmail ? 'email' : 'tel'} error={error?.[language]} disabled={busy || Boolean(existingValue)} />
    <button className="auth-submit" type="submit" disabled={!valid || busy}>{language === 'fa' ? 'ادامه' : 'Continue'}</button>
    <button className="auth-secondary" type="button" disabled={busy} onClick={() => setOpen(false)}>{language === 'fa' ? 'انصراف' : 'Cancel'}</button>
  </form>;
}
