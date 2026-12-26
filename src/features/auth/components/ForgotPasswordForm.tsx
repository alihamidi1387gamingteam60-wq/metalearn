'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { showToast } from '@/components/ui/toast/toast';
import { AuthNavigationLink } from './AuthNavigationLink';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost, AuthApiError } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { getPasswordChecks, isPasswordChecklistComplete, isValidEmail, isValidPhone, normalizePhone, validNewPassword, validationMessage } from '@/features/auth/validation';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PhoneOtpStep } from './PhoneOtpStep';

type Channel = 'phone' | 'email';
type Step = 'request' | 'code' | 'password' | 'done';

export function ForgotPasswordForm() {
  const { language } = useLocale();
  const { clearAuthenticatedUser } = useAuthUI();
  const [method, setMethod] = useState<Channel>('phone');
  const [step, setStep] = useState<Step>('request');
  const [identifier, setIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<Localized | null>(null);
  const [busy, setBusy] = useState(false);
  const checks = getPasswordChecks(newPassword, confirm);
  const normalized = method === 'phone' ? normalizePhone(identifier) : identifier.trim();
  const validIdentifier = method === 'phone' ? isValidPhone(identifier) : isValidEmail(identifier);
  function failureMessage(error: unknown): Localized {
    if (error instanceof AuthApiError && error.status === 429) return { fa: 'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many requests. Please try again later.' };
    if (process.env.NODE_ENV === 'production' || !(error instanceof AuthApiError)) return { fa: 'سرویس بازیابی در دسترس نیست؛ دوباره تلاش کنید.', en: 'Recovery is unavailable. Please try again.' };
    return {
      fa: `بازیابی انجام نشد. مرحله: ${error.stage}، کد: ${error.status || 'ارتباط'}.`,
      en: `Recovery failed. Stage: ${error.stage}, status: ${error.status || 'network'}.`,
    };
  }

  async function requestCode() { await authPost('recovery/request', { identifier: normalized, channel: method }); }
  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || !validIdentifier) return;
    setBusy(true); setError(null);
    try { await requestCode(); setStep('code'); showToast({ fa: 'درخواست ثبت شد؛ در صورت واجد شرایط بودن ادامه دهید.', en: 'Request received; continue if eligible.' }, 'info'); }
    catch (error) { const message = failureMessage(error); setError(message); showToast(message, 'error'); }
    finally { setBusy(false); }
  }
  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || !isPasswordChecklistComplete(checks)) return;
    setBusy(true); setError(null);
    try { await authPost('recovery/reset-password', { newPassword }); clearAuthenticatedUser(); setNewPassword(''); setConfirm(''); setStep('done'); showToast({ fa: 'رمز عبور با موفقیت تغییر کرد.', en: 'Password changed successfully.' }, 'success'); }
    catch (error) { const message = failureMessage(error); setError(message); showToast(message, 'error'); }
    finally { setBusy(false); }
  }
  function selectMethod(next: Channel) { if (busy) return; setMethod(next); setIdentifier(''); setError(null); }

  if (step === 'done') return (
    <div className="auth-form"><header className="auth-header"><h1 className="auth-title">{AUTH_TEXT.forgot.doneTitle[language]}</h1><p className="auth-subtitle">{AUTH_TEXT.forgot.doneBody[language]}</p></header><Link className="auth-submit" href="/login">{AUTH_TEXT.forgot.backToLogin[language]}</Link></div>
  );
  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">{step === 'password' ? AUTH_TEXT.forgot.newPassTitle[language] : AUTH_TEXT.forgot.title[language]}</h1>
        <p className="auth-subtitle">{step === 'password' ? AUTH_TEXT.forgot.newPassSubtitle[language] : AUTH_TEXT.forgot.subtitle[language]}</p>
      </header>
      {step === 'request' ? (
        <>
          <div className="auth-tabs" role="tablist" aria-label={AUTH_TEXT.forgot.title[language]}>
            <button className="auth-tab" type="button" role="tab" aria-selected={method === 'phone'} onClick={() => selectMethod('phone')}>{AUTH_TEXT.forgot.tabPhone[language]}</button>
            <button className="auth-tab" type="button" role="tab" aria-selected={method === 'email'} onClick={() => selectMethod('email')}>{AUTH_TEXT.forgot.tabEmail[language]}</button>
          </div>
          <form className="auth-form" onSubmit={handleRequest} noValidate>
            <AuthField key={method} id="recovery-identifier" validate={value => (method === 'email' ? isValidEmail(value) : isValidPhone(value)) ? undefined : (method === 'email' ? validationMessage.email(language) : validationMessage.phone(language))} name="identifier" type={method === 'email' ? 'email' : 'tel'} inputMode={method === 'email' ? 'email' : 'tel'} dir="ltr" label={method === 'email' ? AUTH_TEXT.fields.email[language] : AUTH_TEXT.fields.phone[language]} value={identifier} onChange={value => { setIdentifier(value); setError(null); }} icon={method === 'email' ? 'mail' : 'phone'} required disabled={busy} />
            {error ? <p className="auth-field__error" role="alert">{error[language]}</p> : null}
            <button className="auth-submit" type="submit" disabled={!validIdentifier || busy} aria-busy={busy}>{busy ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.sendCode[language]}</button>
          </form>
        </>
      ) : step === 'code' ? (
        <PhoneOtpStep phone={normalized} contactType={method} onVerified={() => setStep('password')} onVerifyCode={async code => { await authPost('recovery/verify', { code }); }} onResendCode={requestCode} onChangePhone={() => setStep('request')} />
      ) : (
        <form className="auth-form" onSubmit={handleReset} noValidate>
          <AuthField id="recovery-password" validate={value => validNewPassword(value) ? undefined : validationMessage.password(language)} name="newPassword" type="password" dir="ltr" label={AUTH_TEXT.fields.newPassword[language]} value={newPassword} onChange={value => { setNewPassword(value); setError(null); }} icon="lock" required autoComplete="new-password" disabled={busy} />
          <AuthField id="recovery-confirm" validate={value => value && value === newPassword ? undefined : validationMessage.confirm(language)} name="confirmPassword" type="password" dir="ltr" label={AUTH_TEXT.fields.confirmNewPassword[language]} value={confirm} onChange={value => { setConfirm(value); setError(null); }} icon="lock" required autoComplete="new-password" error={error?.[language]} disabled={busy} />
          <button className="auth-submit" type="submit" disabled={!isPasswordChecklistComplete(checks) || busy} aria-busy={busy}>{busy ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.savePassword[language]}</button>
        </form>
      )}
      <footer className="auth-footer"><AuthNavigationLink href="/login">{AUTH_TEXT.forgot.backToLogin[language]}</AuthNavigationLink></footer>
    </>
  );
}
