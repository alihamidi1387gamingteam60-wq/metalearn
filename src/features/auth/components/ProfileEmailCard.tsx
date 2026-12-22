'use client';

import { useState } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { authPost } from '@/features/auth/auth-api';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { ProfileContactAdd } from './ProfileContactAdd';

export function ProfileEmailCard({ showNavigation = true }: { showNavigation?: boolean }) {
  const { language } = useLocale();
  const { isSignedIn, profile, requestSignOut } = useAuthUI();

  const [emailError, setEmailError] = useState<Localized | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [signOutError, setSignOutError] = useState<Localized | null>(null);

  async function handleSendVerification() {
    setEmailError(null); setSubmitting(true);
    try { await authPost('email/send-code', {}); setLinkSent(true); showToast({ fa: 'درخواست ثبت شد.', en: 'Request received.' }, 'info'); }
    catch { const message = { fa: 'ارسال کد در دسترس نیست.', en: 'Requesting a code is unavailable.' }; setEmailError(message); showToast(message, 'error'); }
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

      {isSignedIn && (!profile.phone || !profile.phoneVerified) ? <ProfileContactAdd type="phone" existingValue={profile.phone} /> : null}
      {isSignedIn && profile.emailStatus === 'none' ? <ProfileContactAdd type="email" /> : null}
      {isSignedIn && profile.emailStatus !== 'none' && profile.emailStatus !== 'verified' ? (
        <div className="auth-actions">
          <button className="auth-submit" type="button" onClick={() => void handleSendVerification()} disabled={submitting}>
            {profile.emailStatus === 'pending' ? AUTH_TEXT.profile.resendLink[language] : AUTH_TEXT.profile.verifyNow[language]}
          </button>
          <Link className="auth-secondary" href="/verify-email" style={{ width: '100%' }}>{AUTH_TEXT.profile.openVerifyScreen[language]}</Link>
        </div>
      ) : null}

      {emailError ? <p className="auth-field__error" role="alert">{emailError[language]}</p> : null}
      {linkSent && profile.emailStatus !== 'verified' ? (
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="mail" />
            <span>{language === 'fa' ? 'درخواست کد ثبت شد. ایمیل خود را بررسی کنید.' : 'Code requested. Check your email.'}</span>
          </div>
          <Link className="auth-secondary" href="/verify-email?state=verifying">{language === 'fa' ? 'وارد کردن کد تأیید' : 'Enter verification code'}</Link>
        </div>
      ) : null}

      {showNavigation && signOutError ? <p className="auth-field__error" role="alert">{signOutError[language]}</p> : null}
      {showNavigation ? <div className="auth-actions">
        <Link className="auth-secondary" href="/" style={{ flex: 1 }}>
          {AUTH_TEXT.backHome[language]}
        </Link>
        {isSignedIn ? (
          <button className="auth-secondary" type="button" onClick={() => { void requestSignOut().then(confirmed => { if (confirmed) showToast({ fa: 'از حساب خارج شدید.', en: 'Signed out.' }, 'success'); }).catch(() => { const message = { fa: 'خروج انجام نشد؛ دوباره تلاش کنید.', en: 'Sign-out failed. Please try again.' }; setSignOutError(message); showToast(message, 'error'); }); }}>
            {AUTH_TEXT.signOut[language]}
          </button>
        ) : null}
      </div> : null}
    </div>
  );
}
