'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI, waitUiFeedback } from '@/features/auth/auth-ui-context';
import {
  getPasswordChecks,
  isPasswordChecklistComplete,
  isValidEmail,
  isValidPhone
} from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';
import { PasswordChecklist } from './PasswordChecklist';
import { PhoneOtpStep } from './PhoneOtpStep';

type RecoveryMethod = 'phone' | 'email';
type PhoneRecoveryStep = 'phone' | 'otp' | 'password' | 'done';

export function ForgotPasswordForm() {
  const { language } = useLocale();
  const { profile } = useAuthUI();

  const [method, setMethod] = useState<RecoveryMethod>('phone');

  // Email recovery state
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailUnverified, setEmailUnverified] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Phone recovery state
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [phoneStep, setPhoneStep] = useState<PhoneRecoveryStep>('phone');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const checks = getPasswordChecks(newPassword, confirmPassword);
  const canSubmitEmail = isValidEmail(email.trim());
  const canSubmitPhone = isValidPhone(phone);
  const canSubmitPassword = isPasswordChecklistComplete(checks);

  function switchMethod(next: RecoveryMethod) {
    if (next === method || submitting) return;
    setMethod(next);
    setEmailError('');
    setEmailUnverified(false);
    setPhoneError('');
    setPasswordError('');
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError(AUTH_TEXT.errors.emailRequired[language]);
      return;
    }
    if (!isValidEmail(trimmed)) {
      setEmailError(AUTH_TEXT.errors.emailInvalid[language]);
      return;
    }
    setEmailError('');
    setEmailUnverified(false);
    setSubmitting(true);
    await waitUiFeedback(420);
    setSubmitting(false);

    const matchesUnverifiedProfile =
      profile.email.length > 0
      && profile.email.toLowerCase() === trimmed.toLowerCase()
      && profile.emailStatus !== 'verified';
    if (matchesUnverifiedProfile || trimmed.toLowerCase().includes('unverified')) {
      setEmailUnverified(true);
      return;
    }

    setEmailSent(true);
  }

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

  async function handleSaveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!isPasswordChecklistComplete(checks)) {
      setPasswordError(AUTH_TEXT.errors.passwordWeak[language]);
      return;
    }
    setPasswordError('');
    setSubmitting(true);
    await waitUiFeedback(420);
    setSubmitting(false);
    setPhoneStep('done');
  }

  if (emailSent) {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.forgot.inboxTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.forgot.inboxBody[language]}</p>
        </header>
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="mail" />
            <span>{email.trim()}</span>
          </div>
        </div>
        <Link className="auth-submit" href="/login">
          {AUTH_TEXT.forgot.backToLogin[language]}
        </Link>
      </div>
    );
  }

  if (method === 'phone' && phoneStep === 'done') {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.forgot.doneTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.forgot.doneBody[language]}</p>
        </header>
        <Link className="auth-submit" href="/login">
          {AUTH_TEXT.forgot.backToLogin[language]}
        </Link>
      </div>
    );
  }

  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">
          {method === 'phone' && phoneStep === 'password'
            ? AUTH_TEXT.forgot.newPassTitle[language]
            : AUTH_TEXT.forgot.title[language]}
        </h1>
        <p className="auth-subtitle">
          {method === 'phone' && phoneStep === 'password'
            ? AUTH_TEXT.forgot.newPassSubtitle[language]
            : AUTH_TEXT.forgot.subtitle[language]}
        </p>
      </header>

      <div className="auth-tabs" role="tablist" aria-label={AUTH_TEXT.forgot.title[language]}>
        <button
          className="auth-tab"
          type="button"
          role="tab"
          aria-selected={method === 'phone'}
          onClick={() => switchMethod('phone')}
        >
          {AUTH_TEXT.forgot.tabPhone[language]}
        </button>
        <button
          className="auth-tab"
          type="button"
          role="tab"
          aria-selected={method === 'email'}
          onClick={() => switchMethod('email')}
        >
          {AUTH_TEXT.forgot.tabEmail[language]}
        </button>
      </div>

      {method === 'email' ? (
        <form className="auth-form" onSubmit={handleEmailSubmit} noValidate>
          <AuthField
            id="forgot-email"
            name="email"
            type="email"
            inputMode="email"
            dir="ltr"
            label={AUTH_TEXT.fields.email[language]}
            value={email}
            onChange={value => {
              setEmail(value);
              if (emailError) setEmailError('');
              if (emailUnverified) setEmailUnverified(false);
            }}
            icon="mail"
            required
            autoComplete="email"
            error={emailError}
            disabled={submitting}
          />
          {emailUnverified ? (
            <div className="auth-banner auth-banner--warn" role="alert">
              <div className="auth-banner__head">
                <Icon name="alert" />
                <span>{AUTH_TEXT.forgot.emailUnverifiedTitle[language]}</span>
              </div>
              <p className="auth-banner__body">{AUTH_TEXT.forgot.emailUnverifiedBody[language]}</p>
              <button className="auth-secondary" type="button" onClick={() => switchMethod('phone')}>
                {AUTH_TEXT.forgot.tabPhone[language]}
              </button>
            </div>
          ) : null}
          <button className="auth-submit" type="submit" disabled={!canSubmitEmail || submitting} aria-busy={submitting}>
            {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.sendEmail[language]}
          </button>
        </form>
      ) : phoneStep === 'otp' ? (
        <PhoneOtpStep
          phone={phone.trim()}
          onVerified={() => setPhoneStep('password')}
          onChangePhone={() => setPhoneStep('phone')}
        />
      ) : phoneStep === 'password' ? (
        <form className="auth-form" onSubmit={handleSaveNewPassword} noValidate>
          <AuthField
            id="forgot-new-password"
            name="newPassword"
            type="password"
            dir="ltr"
            label={AUTH_TEXT.fields.newPassword[language]}
            value={newPassword}
            onChange={value => {
              setNewPassword(value);
              if (passwordError) setPasswordError('');
            }}
            icon="lock"
            required
            autoComplete="new-password"
            disabled={submitting}
          />
          <AuthField
            id="forgot-confirm-password"
            name="confirmNewPassword"
            type="password"
            dir="ltr"
            label={AUTH_TEXT.fields.confirmNewPassword[language]}
            value={confirmPassword}
            onChange={value => {
              setConfirmPassword(value);
              if (passwordError) setPasswordError('');
            }}
            icon="lock"
            required
            autoComplete="new-password"
            error={passwordError}
            disabled={submitting}
          />
          <PasswordChecklist checks={checks} />
          <button className="auth-submit" type="submit" disabled={!canSubmitPassword || submitting} aria-busy={submitting}>
            {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.savePassword[language]}
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={handlePhoneSubmit} noValidate>
          <AuthField
            id="forgot-phone"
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
            {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.forgot.sendCode[language]}
          </button>
        </form>
      )}

      <footer className="auth-footer">
        <AuthNavigationLink href="/login">
          {AUTH_TEXT.forgot.backToLogin[language]}
        </AuthNavigationLink>
      </footer>
    </>
  );
}
