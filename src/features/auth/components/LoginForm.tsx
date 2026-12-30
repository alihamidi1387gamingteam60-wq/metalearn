'use client';
import {guardedReplace} from '@/lib/navigation/guarded-navigation';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthNavigationLink } from './AuthNavigationLink';
import { showToast } from '@/components/ui/toast/toast';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { authPost, currentUser, AuthApiError, type AuthUser } from '@/features/auth/auth-api';
import { isValidEmail, isValidPhone, normalizePhone, validationMessage } from '@/features/auth/validation';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { GoogleButton } from './GoogleButton';

type LoginMethod = 'phone' | 'email';
const suspendedMessage = { fa: 'حساب شما غیرفعال است؛ برای پیگیری با پشتیبانی تماس بگیرید.', en: 'Your account is inactive. Please contact support.' };


export function LoginForm() {
  const { language } = useLocale();
  const { setAuthenticatedUser, consumeModalOpenedInApp } = useAuthUI();
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    const oauth = url.searchParams.get('oauth');
    if (oauth !== 'error' && oauth !== 'suspended' && oauth !== 'limited') return;
    url.searchParams.delete('oauth');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    showToast(oauth === 'limited' ? { fa: 'تعداد درخواست‌های ورود زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many sign-in requests. Please try again later.' } : oauth === 'suspended' ? suspendedMessage : { fa: 'ورود با گوگل انجام نشد؛ دوباره تلاش کنید.', en: 'Google sign-in failed. Please try again.' }, 'error');
  }, [language]);

  const [method, setMethod] = useState<LoginMethod>('phone');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<Localized | null>(null);
  const [phonePassword, setPhonePassword] = useState('');
  const [phonePasswordError, setPhonePasswordError] = useState<Localized | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<Localized | null>(null);
  const [passwordError, setPasswordError] = useState<Localized | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const canSubmitPhone = isValidPhone(phone) && phonePassword.length > 0;
  const canSubmitEmail = isValidEmail(email.trim()) && password.length > 0;

  async function handlePhoneSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!phone.trim()) {
      setPhoneError(AUTH_TEXT.errors.phoneRequired);
      return;
    }
    if (!isValidPhone(phone)) {
      setPhoneError(AUTH_TEXT.errors.phoneInvalid);
      return;
    }
    if (!phonePassword) { setPhonePasswordError(AUTH_TEXT.errors.passwordRequired); return; }
    setPhoneError(null); setPhonePasswordError(null); setSubmitting(true);
    try {
      const result = await authPost<{ data: { user: AuthUser } }>('login', { identifier: normalizePhone(phone), password: phonePassword });
      const user = await currentUser().catch(() => null);
      setAuthenticatedUser(user ?? result.data.user);
      showToast({ fa: 'با موفقیت وارد شدید.', en: 'Signed in successfully.' }, 'success');
      setPhonePassword(''); consumeModalOpenedInApp(); guardedReplace(router,'/');
    } catch (error) {
      showToast(error instanceof AuthApiError && error.status === 429 ? { fa: 'تعداد درخواست‌های ورود زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many sign-in requests. Please try again later.' } : error instanceof AuthApiError && error.code === 'ACCOUNT_SUSPENDED' ? suspendedMessage : { fa: 'ورود انجام نشد؛ اطلاعات را بررسی کنید.', en: 'Sign-in failed. Check your details.' }, 'error');
      setPhonePasswordError(error instanceof AuthApiError && error.status === 429 ? { fa: 'تعداد درخواست‌های ورود زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many sign-in requests. Please try again later.' } : error instanceof AuthApiError && error.code === 'ACCOUNT_SUSPENDED' ? suspendedMessage : error instanceof AuthApiError && error.status === 401
        ? { fa: 'شماره یا رمز عبور نامعتبر است.', en: 'Invalid phone number or password.' }
        : { fa: 'سرویس ورود در دسترس نیست. دوباره تلاش کنید.', en: 'Sign-in is unavailable. Please try again.' });
    } finally { setSubmitting(false); }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    let invalid = false;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError(AUTH_TEXT.errors.emailRequired);
      invalid = true;
    } else if (!isValidEmail(trimmedEmail)) {
      setEmailError(AUTH_TEXT.errors.emailInvalid);
      invalid = true;
    } else {
      setEmailError(null);
    }
    if (!password) {
      setPasswordError(AUTH_TEXT.errors.passwordRequired);
      invalid = true;
    } else {
      setPasswordError(null);
    }
    if (invalid) return;

    setSubmitting(true);
    try {
      const result = await authPost<{ data: { user: AuthUser } }>('login', { identifier: trimmedEmail, password });
      const user = await currentUser().catch(() => null);
      setAuthenticatedUser(user ?? result.data.user);
      showToast({ fa: 'با موفقیت وارد شدید.', en: 'Signed in successfully.' }, 'success');
      setPassword(''); consumeModalOpenedInApp(); guardedReplace(router,'/');
    } catch (error) {
      showToast(error instanceof AuthApiError && error.status === 429 ? { fa: 'تعداد درخواست‌های ورود زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many sign-in requests. Please try again later.' } : error instanceof AuthApiError && error.code === 'ACCOUNT_SUSPENDED' ? suspendedMessage : { fa: 'ورود انجام نشد؛ اطلاعات را بررسی کنید.', en: 'Sign-in failed. Check your details.' }, 'error');
      setPasswordError(error instanceof AuthApiError && error.status === 429 ? { fa: 'تعداد درخواست‌های ورود زیاد است؛ بعداً دوباره تلاش کنید.', en: 'Too many sign-in requests. Please try again later.' } : error instanceof AuthApiError && error.code === 'ACCOUNT_SUSPENDED' ? suspendedMessage : error instanceof AuthApiError && error.status === 401
        ? { fa: 'ایمیل یا رمز عبور نامعتبر است.', en: 'Invalid email or password.' }
        : { fa: 'سرویس ورود در دسترس نیست. دوباره تلاش کنید.', en: 'Sign-in is unavailable. Please try again.' });
    } finally { setSubmitting(false); }
  }

  function handleSwitchMethod(next: LoginMethod) {
    if (next === method || submitting) return;
    setMethod(next);
    setPhoneError(null);
    setEmailError(null);
    setPasswordError(null);
    setPhonePasswordError(null);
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
                  setPhoneError(null);
                  setMethod('email');
                  return;
                }
                setPhone(value);
                if (phoneError) setPhoneError(null);
              }}
              icon="phone"
              required
              autoComplete="tel"
              error={phoneError?.[language]}
              disabled={submitting}
            />
            <AuthField id="login-phone-password" validate={value => value ? undefined : validationMessage.required(language)} name="password" type="password" dir="ltr"
              label={AUTH_TEXT.fields.password[language]} value={phonePassword} onChange={value => { setPhonePassword(value); if (phonePasswordError) setPhonePasswordError(null); }}
              icon="lock" required autoComplete="current-password" error={phonePasswordError?.[language]} disabled={submitting} />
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
              if (emailError) setEmailError(null);
            }}
            icon="mail"
            required
            autoComplete="username"
            error={emailError?.[language]}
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
              if (passwordError) setPasswordError(null);
            }}
            icon="lock"
            required
            autoComplete="current-password"
            error={passwordError?.[language]}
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
