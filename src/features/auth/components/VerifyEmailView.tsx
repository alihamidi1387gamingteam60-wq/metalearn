'use client';

import { useState } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost, currentUser } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { PhoneOtpStep } from './PhoneOtpStep';

export function VerifyEmailView() {
  const { language } = useLocale();
  const { profile, isSignedIn, setAuthenticatedUser } = useAuthUI();
  const params = useSearchParams();
  const [step, setStep] = useState<'start' | 'code' | 'success'>(() => params.get('state') === 'verifying' ? 'code' : 'start');
  const [error, setError] = useState<Localized | null>(null);
  const [busy, setBusy] = useState(false);
  async function send() { await authPost('email/send-code', {}); }
  async function begin() {
    setBusy(true); setError(null);
    try { await send(); setStep('code'); showToast({ fa: 'درخواست ثبت شد؛ در صورت واجد شرایط بودن کد ارسال می‌شود.', en: 'Request received; a code is sent if eligible.' }, 'info'); }
    catch { const message = { fa: 'ارسال کد در دسترس نیست؛ ابتدا وارد حساب شوید.', en: 'Unable to request a code. Please sign in.' }; setError(message); showToast(message, 'error'); }
    finally { setBusy(false); }
  }
  return (
    <div className="auth-form">
      <header className="auth-header" style={{ marginBottom: 8 }}><h1 className="auth-title">{AUTH_TEXT.verifyEmail.title[language]}</h1></header>
      {step === 'success' ? (
        <div className="auth-banner auth-banner--accent" role="status"><div className="auth-banner__head"><Icon name="check" /><span>{AUTH_TEXT.verifyEmail.successTitle[language]}</span></div><p className="auth-banner__body">{AUTH_TEXT.verifyEmail.successBody[language]}</p></div>
      ) : step === 'code' ? (
        <PhoneOtpStep contactType="email" phone={profile.email || (language === 'fa' ? 'ایمیل حساب' : 'Account email')} onVerified={() => { setStep('success'); showToast({ fa: 'ایمیل تأیید شد.', en: 'Email verified.' }, 'success'); }} onVerifyCode={async code => { await authPost('email/verify-code', { code }); try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* Verification succeeded; session data can refresh later. */ } }} onResendCode={send} />
      ) : (
        <div className="auth-banner auth-banner--warn" role="status"><div className="auth-banner__head"><Icon name="mail" /><span>{language === 'fa' ? 'دریافت کد تأیید ایمیل' : 'Request an email verification code'}</span></div><p className="auth-banner__body">{language === 'fa' ? 'اگر ایمیل تأییدنشده‌ای در حساب شما باشد، کد ارسال می‌شود.' : 'If your account has an eligible unverified email, a code will be sent.'}</p><button className="auth-secondary" type="button" onClick={() => void begin()} disabled={busy || !isSignedIn}>{language === 'fa' ? 'درخواست کد' : 'Request code'}</button>{error ? <p className="auth-field__error" role="alert">{error[language]}</p> : null}</div>
      )}
      <div className="auth-actions"><Link className="auth-submit" href="/">{AUTH_TEXT.verifyEmail.returnApp[language]}</Link><Link className="auth-secondary" href="/profile" style={{ width: '100%' }}>{AUTH_TEXT.profileLink[language]}</Link></div>
    </div>
  );
}
