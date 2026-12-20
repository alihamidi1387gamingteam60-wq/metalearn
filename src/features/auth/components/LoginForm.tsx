'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { authPost, AuthApiError, type AuthUser } from '@/features/auth/auth-api';
import { isValidEmail, isValidPhone, normalizePhone, validationMessage } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { GoogleButton } from './GoogleButton';

type LoginMethod = 'phone' | 'email';

export function LoginForm() {
  const { language } = useLocale();
  const { setAuthenticatedUser } = useAuthUI();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('oauth') !== 'error') return;
    url.searchParams.delete('oauth');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    showToast(language === 'fa' ? 'ورود با گوگل انجام نشد؛ دوباره تلاش کنید.' : 'Google sign-in failed. Please try again.', 'error');
  }, [language]);

  const [method, setMethod] = useState<LoginMethod>('phone');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [phonePassword, setPhonePassword] = useState('');
  const [phonePasswordError, setPhonePasswordError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const canSubmitPhone = isValidPhone(phone) && phonePassword.length > 0;
  const canSubmitEmail = isValidEmail(email.trim()) && password.length > 0;

  async function handlePhoneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!phone.trim()) {
      setPhoneError(AUTH_TEXT.errors.phoneRequired[language]);
      return;
    }
    if (!isValidPhone(phone)) {
      setPhoneError(AUTH_TEXT.errors.phoneInvalid[language]);
      return;
    }
    if (!phonePassword) { setPhonePasswordError(AUTH_TEXT.errors.passwordRequired[language]); return; }
    setPhoneError(''); setPhonePasswordError(''); setSubmitting(true);
    try {
      const result = await authPost<{ data: { user: AuthUser } }>('login', { identifier: normalizePhone(phone), password: phonePassword });
      setAuthenticatedUser(result.data.user);
      showToast(language === 'fa' ? 'با موفقیت وارد شدید.' : 'Signed in successfully.', 'success');
      setPhonePassword(''); setDone(true);
    } catch (error) {
      showToast(language === 'fa' ? 'ورود انجام نشد؛ اطلاعات را بررسی کنید.' : 'Sign-in failed. Check your details.', 'error');
      setPhonePasswordError(error instanceof AuthApiError && error.status === 401
        ? (language === 'fa' ? 'شماره یا رمز عبور نامعتبر است.' : 'Invalid phone number or password.')
        : (language === 'fa' ? 'سرویس ورود در دسترس نیست. دوباره تلاش کنید.' : 'Sign-in is unavailable. Please try again.'));
    } finally { setSubmitting(false); }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    let invalid = false;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError(AUTH_TEXT.errors.emailRequired[language]);
      invalid = true;
    } else if (!isValidEmail(trimmedEmail)) {
      setEmailError(AUTH_TEXT.errors.emailInvalid[language]);
      invalid = true;
    } else {
      setEmailError('');
    }
    if (!password) {
      setPasswordError(AUTH_TEXT.errors.passwordRequired[language]);
      invalid = true;
    } else {
      setPasswordError('');
    }
    if (invalid) return;

    setSubmitting(true);
    try {
      const result = await authPost<{ data: { user: AuthUser } }>('login', { identifier: trimmedEmail, password });
      setAuthenticatedUser(result.data.user);
      showToast(language === 'fa' ? 'با موفقیت وارد شدید.' : 'Signed in successfully.', 'success');
      setPassword(''); setDone(true);
    } catch (error) {
      showToast(language === 'fa' ? 'ورود انجام نشد؛ اطلاعات را بررسی کنید.' : 'Sign-in failed. Check your details.', 'error');
      setPasswordError(error instanceof AuthApiError && error.status === 401
        ? (language === 'fa' ? 'ایمیل یا رمز عبور نامعتبر است.' : 'Invalid email or password.')
        : (language === 'fa' ? 'سرویس ورود در دسترس نیست. دوباره تلاش کنید.' : 'Sign-in is unavailable. Please try again.'));
    } finally { setSubmitting(false); }
  }

  function handleSwitchMethod(next: LoginMethod) {
    if (next === method || submitting) return;
    setMethod(next);
    setPhoneError('');
    setEmailError('');
    setPasswordError('');
    setPhonePasswordError('');
  }

  if (done) {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.login.doneTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.login.doneBody[language]}</p>
        </header>
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="shield" />
            <span>{AUTH_TEXT.login.doneTitle[language]}</span>
          </div>
        </div>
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
        <h1 className="auth-title">{AUTH_TEXT.login.title[language]}</h1>
        <p className="auth-subtitle">{AUTH_TEXT.login.subtitle[language]}</p>
      </header>

      <GoogleButton />
      <div className="auth-tabs" role="tablist" aria-label={AUTH_TEXT.login.title[language]}>
        <button
          className="auth-tab"
          type="button"
          role="tab"
          aria-selected={method === 'phone'}
          onClick={() => handleSwitchMethod('phone')}
        >
          {AUTH_TEXT.login.tabPhone[language]}
        </button>
        <button
          className="auth-tab"
          type="button"
          role="tab"
          aria-selected={method === 'email'}
          onClick={() => handleSwitchMethod('email')}
        >
          {AUTH_TEXT.login.tabEmail[language]}
        </button>
      </div>

      {method === 'phone' ? (
          <form className="auth-form" onSubmit={handlePhoneSubmit} noValidate>
            <AuthField
              id="login-phone"
              validate={value => isValidPhone(value) ? undefined : validationMessage.phone(language)}
              name="phone"
              type="tel"
              inputMode="tel"
              dir="ltr"
              label={AUTH_TEXT.fields.phone[language]}
              value={phone}
              onChange={value => {
                // Password managers sometimes put a saved email in the phone field.
                // Move it to the matching tab instead of treating it as a phone number.
                if (value.includes('@')) {
                  setEmail(value);
                  setPhone('');
                  setPhoneError('');
                  setMethod('email');
                  return;
                }
                setPhone(value);
                if (phoneError) setPhoneError('');
              }}
              icon="phone"
              required
              autoComplete="tel"
              error={phoneError}
              disabled={submitting}
            />
            <AuthField id="login-phone-password" validate={value => value ? undefined : validationMessage.required(language)} name="password" type="password" dir="ltr"
              label={AUTH_TEXT.fields.password[language]} value={phonePassword} onChange={value => { setPhonePassword(value); if (phonePasswordError) setPhonePasswordError(''); }}
              icon="lock" required autoComplete="current-password" error={phonePasswordError} disabled={submitting} />
            <div className="auth-inline-row"><AuthNavigationLink href="/forgot-password">{AUTH_TEXT.login.forgot[language]}</AuthNavigationLink></div>
            <button className="auth-submit" type="submit" disabled={!canSubmitPhone || submitting} aria-busy={submitting}>
              {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.login.submitEmail[language]}
            </button>
          </form>
      ) : (
        <form className="auth-form" onSubmit={handleEmailSubmit} noValidate>
          <p className="auth-hint">{language === 'fa' ? 'برای ورود با ایمیل، ابتدا باید آن را تأیید کرده باشید. برای تأیید اولیه با شماره موبایل وارد شوید.' : 'Email sign-in requires a verified email. To verify it for the first time, sign in with your phone.'}</p>
          <AuthField
            id="login-email"
            validate={value => isValidEmail(value) ? undefined : validationMessage.email(language)}
            name="email"
            type="email"
            inputMode="email"
            dir="ltr"
            label={AUTH_TEXT.fields.email[language]}
            value={email}
            onChange={value => {
              setEmail(value);
              if (emailError) setEmailError('');
            }}
            icon="mail"
            required
            autoComplete="username"
            error={emailError}
            disabled={submitting}
          />
          <AuthField
            id="login-password"
            validate={value => value ? undefined : validationMessage.required(language)}
            name="password"
            type="password"
            dir="ltr"
            label={AUTH_TEXT.fields.password[language]}
            value={password}
            onChange={value => {
              setPassword(value);
              if (passwordError) setPasswordError('');
            }}
            icon="lock"
            required
            autoComplete="current-password"
            error={passwordError}
            disabled={submitting}
          />


          <div className="auth-inline-row">
            <AuthNavigationLink href="/forgot-password">
              {AUTH_TEXT.login.forgot[language]}
            </AuthNavigationLink>
          </div>

          <button className="auth-submit" type="submit" disabled={!canSubmitEmail || submitting} aria-busy={submitting}>
            {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.login.submitEmail[language]}
          </button>
        </form>
      )}

      <footer className="auth-footer">
        <span>{AUTH_TEXT.login.noAccount[language]}</span>
        <AuthNavigationLink href="/register">
          {AUTH_TEXT.login.goRegister[language]}
        </AuthNavigationLink>
      </footer>
    </>
  );
}
