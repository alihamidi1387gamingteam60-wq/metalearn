'use client';
import {guardedReplace} from '@/lib/navigation/guarded-navigation';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthNavigationLink } from './AuthNavigationLink';
import { showToast } from '@/components/ui/toast/toast';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { getPasswordChecks, isPasswordChecklistComplete, isValidPhone, normalizePhone, isValidFullName, validNewPassword, validationMessage } from '@/features/auth/validation';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { GoogleButton } from './GoogleButton';
import { PhoneOtpStep } from './PhoneOtpStep';

type RegisterStep = 'form' | 'otp';

interface FormErrors {
  fullName?: Localized;
  phone?: Localized;
  password?: Localized;
  terms?: Localized;
  form?: Localized;
}

export function RegisterForm() {
  const { language } = useLocale();
  const { setAuthenticatedUser, consumeModalOpenedInApp } = useAuthUI();
  const router = useRouter();

  const [step, setStep] = useState<RegisterStep>('form');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);


  const checks = getPasswordChecks(password, confirmPassword);
  const canSubmit =
    isValidFullName(fullName)
    && isValidPhone(phone)
    && isPasswordChecklistComplete(checks)
    && acceptedTerms;

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FormErrors = {};
    if (!isValidFullName(fullName)) nextErrors.fullName = { fa: validationMessage.name('fa'), en: validationMessage.name('en') };
    if (!phone.trim()) nextErrors.phone = AUTH_TEXT.errors.phoneRequired;
    else if (!isValidPhone(phone)) nextErrors.phone = AUTH_TEXT.errors.phoneInvalid;
    if (!isPasswordChecklistComplete(checks)) nextErrors.password = AUTH_TEXT.errors.passwordWeak;
    if (!acceptedTerms) nextErrors.terms = AUTH_TEXT.errors.termsRequired;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authPost('register', { fullName: fullName.trim(), phone: normalizePhone(phone), password, confirmPassword, termsAccepted: acceptedTerms });
      setPassword(''); setConfirmPassword(''); setStep('otp');
    } catch (error) {
      const status = error instanceof AuthApiError ? error.status : 0;
      const stage = error instanceof AuthApiError ? error.stage : 'unknown';
      const message: Localized = status === 429 ? { fa: 'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many requests. Please try again later.' } : process.env.NODE_ENV === 'production'
        ? { fa: 'ثبت‌نام در دسترس نیست؛ دوباره تلاش کنید.', en: 'Registration is unavailable. Please try again.' }
        : { fa: `ثبت‌نام انجام نشد. مرحله: ${stage}، کد: ${status || 'ارتباط'}.`, en: `Registration failed. Stage: ${stage}, status: ${status || 'network'}.` };
      setErrors(previous => ({ ...previous, form: message }));
      showToast(message, 'error');
    }
    finally { setSubmitting(false); }
  }

  function handlePhoneVerified() {
    consumeModalOpenedInApp();
    showToast({ fa: 'ثبت‌نام با موفقیت تکمیل شد.', en: 'Registration completed successfully.' }, 'success');
    guardedReplace(router,'/');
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
          verificationContext="registration"
          onVerified={handlePhoneVerified}
          onVerifyCode={async code => { await authPost('phone/verify-code', { code }); try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* Cookies were issued; session hydration can be retried. */ } }}
          onResendCode={async () => { await authPost('phone/send-code', {}); }}
          onChangePhone={() => setStep('form')}
        />
      </>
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
          error={errors.fullName?.[language]}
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
          error={errors.phone?.[language]}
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
          error={errors.password && !confirmPassword ? errors.password[language] : undefined}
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
              {errors.terms[language]}
            </p>
          ) : null}
        </div>

        {errors.form ? <p className="auth-field__error" role="alert">{errors.form[language]}</p> : null}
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
