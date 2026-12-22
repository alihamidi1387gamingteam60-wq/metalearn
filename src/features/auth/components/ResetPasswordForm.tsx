'use client';

import { useState } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { AuthNavigationLink } from './AuthNavigationLink';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { authPost } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { getPasswordChecks, isPasswordChecklistComplete, validNewPassword, validationMessage } from '@/features/auth/validation';
import { useLocale, type Localized } from '@/hooks/use-locale';
import { AuthField } from './AuthField';

export function ResetPasswordForm() {
  const { language } = useLocale();
  const { clearAuthenticatedUser } = useAuthUI();
  const searchParams = useSearchParams();
  const stateParam = searchParams.get('state');
  const isInvalidOrExpired = stateParam === 'expired' || stateParam === 'invalid';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<Localized | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

  const checks = getPasswordChecks(newPassword, confirmPassword);
  const canSubmit = isPasswordChecklistComplete(checks);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!isPasswordChecklistComplete(checks)) {
      setError(AUTH_TEXT.errors.passwordWeak);
      return;
    }
    setError(null);
    setSubmitting(true);
    try { await authPost('recovery/reset-password', { newPassword }); clearAuthenticatedUser(); setNewPassword(''); setConfirmPassword(''); setSucceeded(true); showToast({ fa: 'رمز عبور با موفقیت تغییر کرد.', en: 'Password changed successfully.' }, 'success'); }
    catch { const message = { fa: 'درخواست معتبر نیست یا سرویس در دسترس نیست.', en: 'The request is invalid or the service is unavailable.' }; setError(message); showToast(message, 'error'); }
    finally { setSubmitting(false); }
  }

  if (isInvalidOrExpired) {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.reset.invalidTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.reset.invalidBody[language]}</p>
        </header>
        <div className="auth-banner auth-banner--error" role="alert">
          <div className="auth-banner__head">
            <Icon name="alert" />
            <span>{AUTH_TEXT.reset.invalidTitle[language]}</span>
          </div>
        </div>
        <Link className="auth-submit" href="/forgot-password">
          {AUTH_TEXT.reset.requestAgain[language]}
        </Link>
        <footer className="auth-footer">
          <AuthNavigationLink href="/login">
            {AUTH_TEXT.reset.backToLogin[language]}
          </AuthNavigationLink>
        </footer>
      </div>
    );
  }

  if (succeeded) {
    return (
      <div className="auth-form">
        <header className="auth-header" style={{ marginBottom: 8 }}>
          <h1 className="auth-title">{AUTH_TEXT.reset.successTitle[language]}</h1>
          <p className="auth-subtitle">{AUTH_TEXT.reset.successBody[language]}</p>
        </header>
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="check" />
            <span>{AUTH_TEXT.reset.successTitle[language]}</span>
          </div>
        </div>
        <Link className="auth-submit" href="/login">
          {AUTH_TEXT.reset.backToLogin[language]}
        </Link>
      </div>
    );
  }

  return (
    <>
      <header className="auth-header">
        <h1 className="auth-title">{AUTH_TEXT.reset.title[language]}</h1>
        <p className="auth-subtitle">{AUTH_TEXT.reset.subtitle[language]}</p>
      </header>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <AuthField
          id="reset-new-password"
          validate={value => validNewPassword(value) ? undefined : validationMessage.password(language)}
          name="newPassword"
          type="password"
          dir="ltr"
          label={AUTH_TEXT.fields.newPassword[language]}
          value={newPassword}
          onChange={value => {
            setNewPassword(value);
            if (error) setError(null);
          }}
          icon="lock"
          required
          autoComplete="new-password"
          disabled={submitting}
        />
        <AuthField
          id="reset-confirm-password"
          validate={value => value && value === newPassword ? undefined : validationMessage.confirm(language)}
          name="confirmNewPassword"
          type="password"
          dir="ltr"
          label={AUTH_TEXT.fields.confirmNewPassword[language]}
          value={confirmPassword}
          onChange={value => {
            setConfirmPassword(value);
            if (error) setError(null);
          }}
          icon="lock"
          required
          autoComplete="new-password"
          error={error?.[language]}
          disabled={submitting}
        />
        <button className="auth-submit" type="submit" disabled={!canSubmit || submitting} aria-busy={submitting}>
          {submitting ? AUTH_TEXT.submitting[language] : AUTH_TEXT.reset.submit[language]}
        </button>
      </form>
      <footer className="auth-footer">
        <AuthNavigationLink href="/login">
          {AUTH_TEXT.reset.backToLogin[language]}
        </AuthNavigationLink>
      </footer>
    </>
  );
}
