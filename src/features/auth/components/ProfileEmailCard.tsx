'use client';

import { useState } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { isValidEmail } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';
import { AuthField } from './AuthField';

export function ProfileEmailCard() {
  const { language } = useLocale();
  const { isSignedIn, profile, signOut, setAuthenticatedUser } = useAuthUI();

  const [addingEmail, setAddingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const canSubmitEmail = isValidEmail(emailInput.trim());

  async function handleAddEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = emailInput.trim();
    if (!trimmed) {
      setEmailError(AUTH_TEXT.errors.emailRequired[language]);
      return;
    }
    if (!isValidEmail(trimmed)) {
      setEmailError(AUTH_TEXT.errors.emailInvalid[language]);
      return;
    }
    setEmailError(''); setSubmitting(true);
    try {
      await authPost('email/add', { email: trimmed });
      setLinkSent(true); setAddingEmail(false); setEmailInput('');
      showToast(language === 'fa' ? 'درخواست ثبت شد.' : 'Request received.', 'info');
      try { const user = await currentUser(); if (user) setAuthenticatedUser(user); } catch { /* Generic acknowledgement; refresh can be retried. */ }
    } catch (error) {
      showToast(language === 'fa' ? 'درخواست انجام نشد.' : 'Request failed.', 'error');
      setEmailError(error instanceof AuthApiError && error.status === 403
        ? (language === 'fa' ? 'برای افزودن ایمیل دوباره وارد حساب شوید.' : 'Please sign in again before adding an email.')
        : (language === 'fa' ? 'درخواست در دسترس نیست؛ دوباره تلاش کنید.' : 'Request unavailable. Please try again.'));
    } finally { setSubmitting(false); }
  }

  async function handleSendVerification() {
    setEmailError(''); setSubmitting(true);
    try { await authPost('email/send-code', {}); setLinkSent(true); showToast(language === 'fa' ? 'درخواست ثبت شد.' : 'Request received.', 'info'); }
    catch { const message = language === 'fa' ? 'ارسال کد در دسترس نیست.' : 'Requesting a code is unavailable.'; setEmailError(message); showToast(message, 'error'); }
    finally { setSubmitting(false); }
  }

  const badgeLabel =
    profile.emailStatus === 'verified'
      ? AUTH_TEXT.profile.verified[language]
      : profile.emailStatus === 'pending'
        ? AUTH_TEXT.profile.pending[language]
        : profile.emailStatus === 'unverified'
          ? AUTH_TEXT.profile.unverified[language]
          : AUTH_TEXT.profile.noEmail[language];

  const badgeClass =
    profile.emailStatus === 'verified'
      ? 'auth-badge auth-badge--verified'
      : profile.emailStatus === 'pending'
        ? 'auth-badge auth-badge--pending'
        : 'auth-badge';

  return (
    <div className="auth-form">
      <header className="auth-header" style={{ marginBottom: 8 }}>
        <h1 className="auth-title">{AUTH_TEXT.profile.title[language]}</h1>
        <p className="auth-subtitle">{AUTH_TEXT.profile.subtitle[language]}</p>
      </header>

      {!isSignedIn ? (
        <div className="auth-banner auth-banner--warn" role="status">
          <div className="auth-banner__head">
            <Icon name="user" />
            <span>{AUTH_TEXT.profile.signedOutNote[language]}</span>
          </div>
          <Link className="auth-secondary" href="/login">
            {AUTH_TEXT.profile.goLogin[language]}
          </Link>
        </div>
      ) : null}

      <div className="auth-status-list">
        {profile.fullName ? (
          <div className="auth-status-row">
            <span>{AUTH_TEXT.profile.nameLabel[language]}</span>
            <strong>{profile.fullName}</strong>
          </div>
        ) : null}
        {profile.phone ? (
          <div className="auth-status-row">
            <span>{AUTH_TEXT.profile.phoneLabel[language]}</span>
            <strong dir="ltr" style={{ fontFamily: 'var(--font-number)' }}>{profile.phone}</strong>
          </div>
        ) : null}
        {profile.phone ? (
          <div className="auth-status-row">
            <span>{language === 'fa' ? 'وضعیت شماره همراه' : 'Phone status'}</span>
            <span className={profile.phoneVerified ? 'auth-badge auth-badge--verified' : 'auth-badge'}>
              {profile.phoneVerified ? AUTH_TEXT.profile.verified[language] : AUTH_TEXT.profile.unverified[language]}
            </span>
          </div>
        ) : null}
        <div className="auth-status-row">
          <span>{AUTH_TEXT.profile.emailSection[language]}</span>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>
        {profile.email ? (
          <div className="auth-status-row">
            <span>{AUTH_TEXT.fields.email[language]}</span>
            <strong dir="ltr" style={{ fontFamily: 'var(--font-number)' }}>{profile.email}</strong>
          </div>
        ) : null}
      </div>

      {profile.emailStatus === 'none' ? (
        addingEmail ? (
          <form className="auth-form" onSubmit={handleAddEmail} noValidate>
            <AuthField
              id="profile-add-email"
              name="email"
              type="email"
              inputMode="email"
              dir="ltr"
              label={AUTH_TEXT.fields.email[language]}
              value={emailInput}
              onChange={value => {
                setEmailInput(value);
                if (emailError) setEmailError('');
              }}
              icon="mail"
              required
              autoComplete="email"
              error={emailError}
              disabled={submitting}
            />
            <div className="auth-actions">
              <button className="auth-submit" type="submit" disabled={!canSubmitEmail || submitting} aria-busy={submitting}>
                {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.profile.saveEmail[language]}
              </button>
              <button className="auth-secondary" type="button" onClick={() => setAddingEmail(false)} style={{ width: '100%' }}>
                {AUTH_TEXT.closeModal[language]}
              </button>
            </div>
          </form>
        ) : (
          <button className="auth-submit" type="button" disabled={!isSignedIn} onClick={() => setAddingEmail(true)}>
            {AUTH_TEXT.profile.addEmail[language]}
          </button>
        )
      ) : profile.emailStatus !== 'verified' ? (
        <div className="auth-actions">
          <button className="auth-submit" type="button" onClick={() => void handleSendVerification()} disabled={submitting}>
            {profile.emailStatus === 'pending'
              ? AUTH_TEXT.profile.resendLink[language]
              : AUTH_TEXT.profile.verifyNow[language]}
          </button>
          <Link className="auth-secondary" href="/verify-email" style={{ width: '100%' }}>
            {AUTH_TEXT.profile.openVerifyScreen[language]}
          </Link>
        </div>
      ) : null}

      {emailError && !addingEmail ? <p className="auth-field__error" role="alert">{emailError}</p> : null}
      {linkSent && profile.emailStatus !== 'verified' ? (
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="mail" />
            <span>{language === 'fa' ? 'اگر ایمیل واجد شرایط باشد، کد ارسال می‌شود.' : 'If the email is eligible, a code will be sent.'}</span>
          </div>
          <Link className="auth-secondary" href="/verify-email?state=verifying">{language === 'fa' ? 'وارد کردن کد تأیید' : 'Enter verification code'}</Link>
        </div>
      ) : null}

      {signOutError ? <p className="auth-field__error" role="alert">{signOutError}</p> : null}
      <div className="auth-actions">
        <Link className="auth-secondary" href="/" style={{ flex: 1 }}>
          {AUTH_TEXT.backHome[language]}
        </Link>
        {isSignedIn ? (
          <button className="auth-secondary" type="button" onClick={() => { void signOut().then(() => showToast(language === 'fa' ? 'از حساب خارج شدید.' : 'Signed out.', 'success')).catch(() => { const message = language === 'fa' ? 'خروج انجام نشد؛ دوباره تلاش کنید.' : 'Sign-out failed. Please try again.'; setSignOutError(message); showToast(message, 'error'); }); }}>
            {AUTH_TEXT.signOut[language]}
          </button>
        ) : null}
      </div>
    </div>
  );
}
