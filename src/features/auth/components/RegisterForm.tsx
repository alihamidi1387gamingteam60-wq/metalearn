'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { getPasswordChecks, isPasswordChecklistComplete, isValidEmail, isValidPhone, normalizePhone, isValidFullName, validNewPassword, validationMessage } from '@/features/auth/validation';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { GoogleButton } from './GoogleButton';
import { PhoneOtpStep } from './PhoneOtpStep';

type RegisterStep = 'form' | 'otp' | 'done';

interface FormErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  terms?: string;
  form?: string;
}

export function RegisterForm() {
  const { language } = useLocale();
  const { setAuthenticatedUser } = useAuthUI();

  const [step, setStep] = useState<RegisterStep>('form');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);


  const checks = getPasswordChecks(password, confirmPassword);
  const hasEmail = email.trim().length > 0;
  const canSubmit =
    isValidFullName(fullName)
    && isValidPhone(phone)
    && (!hasEmail || isValidEmail(email))
    && isPasswordChecklistComplete(checks)
    && acceptedTerms;

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FormErrors = {};
    if (!isValidFullName(fullName)) nextErrors.fullName = validationMessage.name(language);
    if (!phone.trim()) nextErrors.phone = AUTH_TEXT.errors.phoneRequired[language];
    else if (!isValidPhone(phone)) nextErrors.phone = AUTH_TEXT.errors.phoneInvalid[language];
    if (hasEmail && !isValidEmail(email)) nextErrors.email = AUTH_TEXT.errors.emailInvalid[language];
    if (!isPasswordChecklistComplete(checks)) nextErrors.password = AUTH_TEXT.errors.passwordWeak[language];
    if (!acceptedTerms) nextErrors.terms = AUTH_TEXT.errors.termsRequired[language];

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authPost('register', { fullName: fullName.trim(), phone: normalizePhone(phone), ...(hasEmail ? { email: email.trim() } : {}), password, confirmPassword, termsAccepted: acceptedTerms });
      setPassword(''); setConfirmPassword(''); setStep('otp');
    } catch (error) {
      const status = error instanceof AuthApiError ? error.status : 0;
      const stage = error instanceof AuthApiError ? error.stage : 'unknown';
      const message = process.env.NODE_ENV === 'production'
        ? (language === 'fa' ? 'ثبت‌نام در دسترس نیست؛ دوباره تلاش کنید.' : 'Registration is unavailable. Please try again.')
        : (language === 'fa' ? `ثبت‌نام انجام نشد. مرحله: ${stage}، کد: ${status || 'ارتباط'}.` : `Registration failed. Stage: ${stage}, status: ${status || 'network'}.`);
      setErrors(previous => ({ ...previous, form: message }));
      showToast(message, 'error');
    }
    finally { setSubmitting(false); }
  }

  function handlePhoneVerified() {
    setStep('done');
    showToast(language === 'fa' ? 'ثبت‌نام با موفقیت تکمیل شد.' : 'Registration completed successfully.', 'success');
  }

  if (step === 'otp') {
    return (
      <>
        <header className="auth-header">
          <h1 className="auth-title">{AUTH_TEXT.register.verifyTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.register.verifySubtitle[language]}</p>
        </header>
        <p className="auth-hint">{language === 'fa' ? 'اگر ادامه ثبت‌نام ممکن نبود، می‌توانید ورود یا بازیابی حساب را امتحان کنید.' : 'If you cannot continue, try signing in or recovering your account.'}</p>
        <PhoneOtpStep
          phone={phone.trim()}
          onVerified={handlePhoneVerified}
          onVerifyCode={async code => { await authPost('phone/verify-code', { code }); try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* Cookies were issued; session hydration can be retried. */ } }}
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
              <Link className="auth-secondary" href="/profile">{language === 'fa' ? 'تأیید ایمیل در حساب کاربری' : 'Verify email in your account'}</Link>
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
          <Link className="auth-submit" href="/profile">
            {AUTH_TEXT.register.goToProfile[language]}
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

      <GoogleButton />
      <form className="auth-form" onSubmit={handleFormSubmit} noValidate>
        <AuthField
          id="register-full-name"
          validate={value => isValidFullName(value) ? undefined : validationMessage.name(language)}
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
          validate={value => isValidPhone(value) ? undefined : validationMessage.phone(language)}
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
          validate={value => !value.trim() || isValidEmail(value) ? undefined : validationMessage.email(language)}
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
          validate={value => validNewPassword(value) ? undefined : validationMessage.password(language)}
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
          validate={value => value && value === password ? undefined : validationMessage.confirm(language)}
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
          error={errors.password && !confirmPassword ? errors.password : undefined}
          disabled={submitting}
        />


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
            <span>{AUTH_TEXT.fields.acceptTerms[language]}</span>
          </label>
          {errors.terms ? (
            <p className="auth-field__error" role="alert" style={{ marginTop: 6 }}>
              {errors.terms}
            </p>
          ) : null}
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
