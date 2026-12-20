'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { getPasswordChecks, isPasswordChecklistComplete, isValidEmail, isValidPhone, normalizePhone } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PasswordChecklist } from './PasswordChecklist';
import { PhoneOtpStep } from './PhoneOtpStep';

type Channel = 'phone' | 'email';
type Step = 'request' | 'code' | 'password' | 'done';

export function ForgotPasswordForm() {
  const { language } = useLocale();
  const { clearAuthenticatedUser } = useAuthUI();
  const [method, setMethod] = useState<Channel>('phone');
  const [channel, setChannel] = useState<Channel>('phone');
  const [step, setStep] = useState<Step>('request');
  const [identifier, setIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const checks = getPasswordChecks(newPassword, confirm);
  const normalized = method === 'phone' ? normalizePhone(identifier) : identifier.trim();
  const validIdentifier = method === 'phone' ? isValidPhone(identifier) : isValidEmail(identifier);
  const unavailable = language === 'fa' ? 'سرویس بازیابی در دسترس نیست؛ دوباره تلاش کنید.' : 'Recovery is unavailable. Please try again.';

  async function requestCode() { await authPost('recovery/request', { identifier: normalized, channel }); }
  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || !validIdentifier) return;
    setBusy(true); setError('');
    try { await requestCode(); setStep('code'); }
    catch { setError(unavailable); }
    finally { setBusy(false); }
  }
  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || !isPasswordChecklistComplete(checks)) return;
    setBusy(true); setError('');
    try { await authPost('recovery/reset-password', { newPassword }); clearAuthenticatedUser(); setNewPassword(''); setConfirm(''); setStep('done'); }
    catch { setError(unavailable); }
    finally { setBusy(false); }
  }
  function selectMethod(next: Channel) { if (busy) return; setMethod(next); setChannel(next); setIdentifier(''); setError(''); }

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
            <AuthField id="recovery-identifier" name="identifier" type={method === 'email' ? 'email' : 'tel'} inputMode={method === 'email' ? 'email' : 'tel'} dir="ltr" label={method === 'email' ? AUTH_TEXT.fields.email[language] : AUTH_TEXT.fields.phone[language]} value={identifier} onChange={value => { setIdentifier(value); setError(''); }} icon={method === 'email' ? 'mail' : 'phone'} required error={error} disabled={busy} />
            <label className="auth-hint" htmlFor="recovery-channel">{language === 'fa' ? 'روش دریافت کد' : 'Code delivery method'}</label>
            <select id="recovery-channel" className="auth-secondary" value={channel} onChange={event => setChannel(event.target.value as Channel)} disabled={busy}>
              <option value="phone">{AUTH_TEXT.forgot.tabPhone[language]}</option>
              <option value="email">{AUTH_TEXT.forgot.tabEmail[language]}</option>
            </select>
            <p className="auth-hint">{language === 'fa' ? 'اگر حساب و روش انتخاب‌شده واجد شرایط باشند، کد ارسال می‌شود.' : 'If the account and selected method are eligible, a code will be sent.'}</p>
            <button className="auth-submit" type="submit" disabled={!validIdentifier || busy} aria-busy={busy}>{busy ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.sendCode[language]}</button>
          </form>
        </>
      ) : step === 'code' ? (
        <PhoneOtpStep phone={normalized} onVerified={() => setStep('password')} onVerifyCode={async code => { await authPost('recovery/verify', { code }); }} onResendCode={requestCode} onChangePhone={() => setStep('request')} />
      ) : (
        <form className="auth-form" onSubmit={handleReset} noValidate>
          <AuthField id="recovery-password" name="newPassword" type="password" dir="ltr" label={AUTH_TEXT.fields.newPassword[language]} value={newPassword} onChange={value => { setNewPassword(value); setError(''); }} icon="lock" required autoComplete="new-password" disabled={busy} />
          <AuthField id="recovery-confirm" name="confirmPassword" type="password" dir="ltr" label={AUTH_TEXT.fields.confirmNewPassword[language]} value={confirm} onChange={value => { setConfirm(value); setError(''); }} icon="lock" required autoComplete="new-password" error={error} disabled={busy} />
          <PasswordChecklist checks={checks} />
          <button className="auth-submit" type="submit" disabled={!isPasswordChecklistComplete(checks) || busy} aria-busy={busy}>{busy ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.savePassword[language]}</button>
        </form>
      )}
      <footer className="auth-footer"><AuthNavigationLink href="/login">{AUTH_TEXT.forgot.backToLogin[language]}</AuthNavigationLink></footer>
    </>
  );
}
