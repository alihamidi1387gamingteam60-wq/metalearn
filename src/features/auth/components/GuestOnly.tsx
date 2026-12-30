'use client';
import {guardedReplace} from '@/lib/navigation/guarded-navigation';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';

/** Never infer authentication from form data or redirect while the session check is unresolved. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { isSignedIn, sessionStatus, retrySession } = useAuthUI();
  const { language } = useLocale();
  const router = useRouter();
  const redirect = sessionStatus === 'ready' && isSignedIn;
  useEffect(() => { if (redirect) guardedReplace(router,'/'); }, [redirect, router]);

  if (redirect) return null;
  if (sessionStatus === 'ready') return <>{children}</>;
  return <div className="auth-guest-status" role={sessionStatus === 'error' ? 'alert' : 'status'}>
    <div className="auth-guest-status__card">
      <p>{sessionStatus === 'error'
        ? (language === 'fa' ? 'بررسی وضعیت حساب ممکن نشد.' : 'Could not check your account status.')
        : (language === 'fa' ? 'در حال بررسی وضعیت حساب…' : 'Checking your account…')}</p>
      {sessionStatus === 'error' ? <div className="auth-guest-status__actions">
        <button type="button" className="auth-secondary" onClick={retrySession}>{language === 'fa' ? 'تلاش دوباره' : 'Try again'}</button>
        <Link className="auth-secondary" href="/">{language === 'fa' ? 'صفحه اصلی' : 'Home'}</Link>
      </div> : null}
    </div>
  </div>;
}
