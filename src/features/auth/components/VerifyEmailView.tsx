'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';

type VerifyStatus = 'verifying' | 'success' | 'expired';

export function VerifyEmailView() {
  const { language } = useLocale();
  const { markEmailVerified } = useAuthUI();
  const searchParams = useSearchParams();
  const stateParam = searchParams.get('state') ?? 'verifying';
  const baseStatus: VerifyStatus =
    stateParam === 'expired' || stateParam === 'invalid'
      ? 'expired'
      : stateParam === 'success'
        ? 'success'
        : 'verifying';

  const [completedParam, setCompletedParam] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  const status: VerifyStatus =
    baseStatus === 'verifying' && completedParam === stateParam ? 'success' : baseStatus;

  useEffect(() => {
    if (baseStatus === 'success') {
      markEmailVerified();
      return;
    }
    if (baseStatus !== 'verifying') return;
    const timer = window.setTimeout(() => {
      setCompletedParam(stateParam);
      markEmailVerified();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [baseStatus, stateParam, markEmailVerified]);

  return (
    <div className="auth-form">
      <header className="auth-header" style={{ marginBottom: 8 }}>
        <h1 className="auth-title">{AUTH_TEXT.verifyEmail.title[language]}</h1>
      </header>

      {status === 'verifying' ? (
        <div className="auth-banner auth-banner--warn" role="status" aria-live="polite">
          <div className="auth-banner__head">
            <Icon name="mail" />
            <span>{AUTH_TEXT.verifyEmail.verifyingTitle[language]}</span>
          </div>
          <p className="auth-banner__body">{AUTH_TEXT.verifyEmail.verifyingBody[language]}</p>
        </div>
      ) : status === 'success' ? (
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="check" />
            <span>{AUTH_TEXT.verifyEmail.successTitle[language]}</span>
          </div>
          <p className="auth-banner__body">{AUTH_TEXT.verifyEmail.successBody[language]}</p>
        </div>
      ) : (
        <div className="auth-banner auth-banner--error" role="alert">
          <div className="auth-banner__head">
            <Icon name="alert" />
            <span>{AUTH_TEXT.verifyEmail.expiredTitle[language]}</span>
          </div>
          <p className="auth-banner__body">{AUTH_TEXT.verifyEmail.expiredBody[language]}</p>
          <button
            className="auth-secondary"
            type="button"
            onClick={() => setResent(true)}
            disabled={resent}
          >
            {resent ? AUTH_TEXT.verifyEmail.resendSent[language] : AUTH_TEXT.verifyEmail.resend[language]}
          </button>
        </div>
      )}

      <div className="auth-actions">
        <Link className="auth-submit" href="/">
          {AUTH_TEXT.verifyEmail.returnApp[language]}
        </Link>
        <Link className="auth-secondary" href="/profile" style={{ width: '100%' }}>
          {AUTH_TEXT.profileLink[language]}
        </Link>
      </div>
    </div>
  );
}
