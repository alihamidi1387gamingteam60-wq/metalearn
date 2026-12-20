'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost } from '@/features/auth/auth-api';
import { getPasswordChecks, isPasswordChecklistComplete, isValidEmail, isValidPhone, normalizePhone } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PasswordChecklist } from './PasswordChecklist';
import { PhoneOtpStep } from './PhoneOtpStep';

type RegisterStep = 'form' | 'otp' | 'done';

interface FormErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  terms?: string;
  privacy?: string;
  form?: string;
}

export function RegisterForm() {
  const { language } = useLocale();

  const [step, setStep] = useState<RegisterStep>('form');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const termsVersion = process.env.NEXT_PUBLIC_TERMS_VERSION ?? '';
  const privacyVersion = process.env.NEXT_PUBLIC_PRIVACY_VERSION ?? '';
  const termsUrl = process.env.NEXT_PUBLIC_TERMS_URL ?? '';
  const privacyUrl = process.env.NEXT_PUBLIC_PRIVACY_URL ?? '';
  const safePolicyUrl = (url: string) => /^\/(?!\/)/.test(url) || /^https:\/\//.test(url);
  const policyReady = /^[A-Za-z0-9._-]{1,64}$/.test(termsVersion) && /^[A-Za-z0-9._-]{1,64}$/.test(privacyVersion) && safePolicyUrl(termsUrl) && safePolicyUrl(privacyUrl);

  const checks = getPasswordChecks(password, confirmPassword);
  const hasEmail = email.trim().length > 0;
  const canSubmit =
    fullName.trim().length > 0
    && isValidPhone(phone)
    && (!hasEmail || isValidEmail(email))
    && isPasswordChecklistComplete(checks)
    && acceptedTerms && acceptedPrivacy;

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FormErrors = {};
    if (!fullName.trim()) nextErrors.fullName = AUTH_TEXT.errors.fullNameRequired[language];
    if (!phone.trim()) nextErrors.phone = AUTH_TEXT.errors.phoneRequired[language];
    else if (!isValidPhone(phone)) nextErrors.phone = AUTH_TEXT.errors.phoneInvalid[language];
    if (hasEmail && !isValidEmail(email)) nextErrors.email = AUTH_TEXT.errors.emailInvalid[language];
    if (!isPasswordChecklistComplete(checks)) nextErrors.password = AUTH_TEXT.errors.passwordWeak[language];
    if (!acceptedTerms) nextErrors.terms = AUTH_TEXT.errors.termsRequired[language];
    if (!acceptedPrivacy) nextErrors.privacy = language === 'fa' ? 'پذیرش سیاست حریم خصوصی لازم است.' : 'Privacy policy acceptance is required.';
    if (!policyReady) nextErrors.form = language === 'fa' ? 'ثبت‌نام تا انتشار سیاست‌های سایت در دسترس نیست.' : 'Registration is unavailable until site policies are published.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authPost('register', { fullName: fullName.trim(), phone: normalizePhone(phone), ...(hasEmail ? { email: email.trim() } : {}), password, termsAccepted: true, privacyAccepted: true, termsVersion, privacyVersion });
      setPassword(''); setConfirmPassword(''); setStep('otp');
    } catch { setErrors(previous => ({ ...previous, form: language === 'fa' ? 'ثبت‌نام در دسترس نیست؛ دوباره تلاش کنید.' : 'Registration is unavailable. Please try again.' })); }
    finally { setSubmitting(false); }
  }

  function handlePhoneVerified() {
    setStep('done');
  }

  if (step === 'otp') {
    return (
      <>
        <header className="auth-header">
          <h1 className="auth-title">{AUTH_TEXT.register.verifyTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.register.verifySubtitle[language]}</p>
        </header>
        <PhoneOtpStep
          phone={phone.trim()}
          onVerified={handlePhoneVerified}
          onVerifyCode={async code => { await authPost('phone/verify-code', { code }); }}
          onResendCode={async () => { await authPost('phone/send-code', {}); }}
          onChangePhone={() => setStep('form')}
        />
      </>
    );
  }

  if (step === 'done') {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.register.doneTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.register.doneBody[language]}</p>
        </header>

        {hasEmail ? (
          <div className="auth-banner auth-banner--warn" role="status">
            <div className="auth-banner__head">
              <Icon name="mail" />
              <span>{AUTH_TEXT.register.emailPendingTitle[language]}</span>
            </div>
            <p className="auth-banner__body">{AUTH_TEXT.register.emailPendingBody[language]}</p>
            <div className="auth-actions">
              <Link className="auth-secondary" href="/login">{language === 'fa' ? 'ورود برای تأیید ایمیل' : 'Sign in to verify email'}</Link>
            </div>
          </div>
        ) : (
          <div className="auth-banner auth-banner--accent" role="status">
            <div className="auth-banner__head">
              <Icon name="check" />
              <span>{AUTH_TEXT.otp.verified[language]}</span>
            </div>
            <p className="auth-banner__body">{AUTH_TEXT.register.noEmailNote[language]}</p>
          </div>
        )}

        <div className="auth-actions">
          <Link className="auth-submit" href="/login">
            {AUTH_TEXT.register.goLogin[language]}
          </Link>
          <Link className="auth-secondary" href="/" style={{ width: '100%' }}>
            {AUTH_TEXT.backHome[language]}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">{AUTH_TEXT.register.title[language]}</h1>
        <p className="auth-subtitle">{AUTH_TEXT.register.subtitle[language]}</p>
      </header>

      <form className="auth-form" onSubmit={handleFormSubmit} noValidate>
        <AuthField
          id="register-full-name"
          name="fullName"
          label={AUTH_TEXT.fields.fullName[language]}
          value={fullName}
          onChange={value => {
            setFullName(value);
            if (errors.fullName) setErrors(previous => ({ ...previous, fullName: undefined }));
          }}
          icon="user"
          required
          autoComplete="name"
          error={errors.fullName}
          disabled={submitting}
        />

        <AuthField
          id="register-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          dir="ltr"
          label={AUTH_TEXT.fields.phone[language]}
          value={phone}
          onChange={value => {
            setPhone(value);
            if (errors.phone) setErrors(previous => ({ ...previous, phone: undefined }));
          }}
          icon="phone"
          required
          autoComplete="tel"
          error={errors.phone}
          disabled={submitting}
        />

        <AuthField
          id="register-email"
          name="email"
          type="email"
          inputMode="email"
          dir="ltr"
          label={AUTH_TEXT.fields.emailOptional[language]}
          value={email}
          onChange={value => {
            setEmail(value);
            if (errors.email) setErrors(previous => ({ ...previous, email: undefined }));
          }}
          icon="mail"
          optional
          autoComplete="email"
          error={errors.email}
          disabled={submitting}
        />

        <AuthField
          id="register-password"
          name="password"
          type="password"
          dir="ltr"
          label={AUTH_TEXT.fields.password[language]}
          value={password}
          onChange={value => {
            setPassword(value);
            if (errors.password) setErrors(previous => ({ ...previous, password: undefined }));
          }}
          icon="lock"
          required
          autoComplete="new-password"
          disabled={submitting}
        />

        <AuthField
          id="register-confirm-password"
          name="confirmPassword"
          type="password"
          dir="ltr"
          label={AUTH_TEXT.fields.confirmPassword[language]}
          value={confirmPassword}
          onChange={value => {
            setConfirmPassword(value);
            if (errors.password) setErrors(previous => ({ ...previous, password: undefined }));
          }}
          icon="lock"
          required
          autoComplete="new-password"
          error={errors.password}
          disabled={submitting}
        />

        <PasswordChecklist checks={checks} />

        <div>
          <label className="auth-checkbox">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={event => {
                setAcceptedTerms(event.target.checked);
                if (errors.terms) setErrors(previous => ({ ...previous, terms: undefined }));
              }}
              aria-required="true"
              aria-invalid={Boolean(errors.terms)}
              disabled={submitting}
            />
            <span>{AUTH_TEXT.fields.acceptTerms[language]} {policyReady ? <a href={termsUrl} target="_blank" rel="noopener noreferrer">{language === 'fa' ? 'مشاهده' : 'View'}</a> : null}</span>
          </label>
          {errors.terms ? (
            <p className="auth-field__error" role="alert" style={{ marginTop: 6 }}>
              {errors.terms}
            </p>
          ) : null}
        </div>

        <div>
          <label className="auth-checkbox">
            <input type="checkbox" checked={acceptedPrivacy} onChange={event => { setAcceptedPrivacy(event.target.checked); if (errors.privacy) setErrors(previous => ({ ...previous, privacy: undefined })); }} aria-required="true" aria-invalid={Boolean(errors.privacy)} disabled={submitting} />
            <span>{language === 'fa' ? 'سیاست حریم خصوصی را می‌پذیرم.' : 'I accept the privacy policy.'} {policyReady ? <a href={privacyUrl} target="_blank" rel="noopener noreferrer">{language === 'fa' ? 'مشاهده' : 'View'}</a> : null}</span>
          </label>
          {errors.privacy ? <p className="auth-field__error" role="alert">{errors.privacy}</p> : null}
        </div>
        {errors.form ? <p className="auth-field__error" role="alert">{errors.form}</p> : null}
        <button className="auth-submit" type="submit" disabled={!canSubmit || submitting} aria-busy={submitting}>
          {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.register.submit[language]}
        </button>
      </form>

      <footer className="auth-footer">
        <span>{AUTH_TEXT.register.haveAccount[language]}</span>
        <AuthNavigationLink href="/login">
          {AUTH_TEXT.register.goLogin[language]}
        </AuthNavigationLink>
      </footer>
    </>
  );
}
