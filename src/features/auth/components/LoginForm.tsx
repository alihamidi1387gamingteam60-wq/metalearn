'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI, waitUiFeedback } from '@/features/auth/auth-ui-context';
import { isValidEmail, isValidPhone } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PhoneOtpStep } from './PhoneOtpStep';

type LoginMethod = 'phone' | 'email';

export function LoginForm() {
  const { language } = useLocale();
  const { profile, completePhoneLogin, completeEmailLogin } = useAuthUI();

  const [method, setMethod] = useState<LoginMethod>('phone');
  const [phone, setPhone] = useState('');
  const [phoneStep, setPhoneStep] = useState<'input' | 'otp'>('input');
  const [phoneError, setPhoneError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [unverifiedNotice, setUnverifiedNotice] = useState(false);
  const [emailResent, setEmailResent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const canSubmitPhone = isValidPhone(phone);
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
    setPhoneError('');
    setSubmitting(true);
    await waitUiFeedback(380);
    setSubmitting(false);
    setPhoneStep('otp');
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
    setUnverifiedNotice(false);
    setEmailResent(false);
    await waitUiFeedback(420);
    setSubmitting(false);

    // UI guard: emails that match an unverified account email (or contain "unverified") show the unverified UI state.
    const matchesUnverifiedProfile =
      profile.email.length > 0
      && profile.email.toLowerCase() === trimmedEmail.toLowerCase()
      && profile.emailStatus !== 'verified';
    if (matchesUnverifiedProfile || trimmedEmail.toLowerCase().includes('unverified')) {
      setUnverifiedNotice(true);
      return;
    }

    completeEmailLogin(trimmedEmail);
    setDone(true);
  }

  function handleSwitchMethod(next: LoginMethod) {
    if (next === method || submitting) return;
    setMethod(next);
    setPhoneError('');
    setEmailError('');
    setPasswordError('');
    setUnverifiedNotice(false);
    setEmailResent(false);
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
        phoneStep === 'otp' ? (
          <PhoneOtpStep
            phone={phone.trim()}
            submitLabel={AUTH_TEXT.login.submitEmail[language]}
            onVerified={() => {
              completePhoneLogin(phone);
              setDone(true);
            }}
            onChangePhone={() => setPhoneStep('input')}
          />
        ) : (
          <form className="auth-form" onSubmit={handlePhoneSubmit} noValidate>
            <AuthField
              id="login-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              dir="ltr"
              label={AUTH_TEXT.fields.phone[language]}
              value={phone}
              onChange={value => {
                setPhone(value);
                if (phoneError) setPhoneError('');
              }}
              icon="phone"
              required
              autoComplete="tel"
              error={phoneError}
              disabled={submitting}
            />
            <button className="auth-submit" type="submit" disabled={!canSubmitPhone || submitting} aria-busy={submitting}>
              {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.login.sendCode[language]}
            </button>
          </form>
        )
      ) : (
        <form className="auth-form" onSubmit={handleEmailSubmit} noValidate>
          <AuthField
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            dir="ltr"
            label={AUTH_TEXT.fields.email[language]}
            value={email}
            onChange={value => {
              setEmail(value);
              if (emailError) setEmailError('');
              if (unverifiedNotice) setUnverifiedNotice(false);
            }}
            icon="mail"
            required
            autoComplete="email"
            error={emailError}
            disabled={submitting}
          />
          <AuthField
            id="login-password"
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

          {unverifiedNotice ? (
            <div className="auth-banner auth-banner--warn" role="alert">
              <div className="auth-banner__head">
                <Icon name="alert" />
                <span>{AUTH_TEXT.login.unverifiedTitle[language]}</span>
              </div>
              <p className="auth-banner__body">{AUTH_TEXT.login.unverifiedBody[language]}</p>
              <div className="auth-actions">
                <button
                  className="auth-secondary"
                  type="button"
                  onClick={() => setEmailResent(true)}
                  disabled={emailResent}
                >
                  {emailResent ? AUTH_TEXT.login.resendEmailSent[language] : AUTH_TEXT.login.resendEmail[language]}
                </button>
                <button className="auth-secondary" type="button" onClick={() => handleSwitchMethod('phone')}>
                  {AUTH_TEXT.login.tabPhone[language]}
                </button>
              </div>
            </div>
          ) : null}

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
