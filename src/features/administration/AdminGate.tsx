'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { currentUser } from '@/features/auth/auth-api';
import { ForbiddenScreen } from '@/features/error-game/ForbiddenScreen';
import { useLocale } from '@/hooks/use-locale';
import '@/features/dashboard/dashboard.css';

/** Refresh an expired access session once, then repeat the server-side owner check. */
export function AdminGate({ status }: { status: number }) {
  const router = useRouter(); const { language } = useLocale(); const fa = language === 'fa';
  const [checking, setChecking] = useState(status === 401); const attempted = useRef(false);
  useEffect(() => {
    if (status !== 401 || attempted.current) return;
    attempted.current = true;
    void currentUser().then(user => { if (user) router.refresh(); }).catch(() => {}).finally(() => setChecking(false));
  }, [status, router]);
  if (status === 403) return <ForbiddenScreen />;
  return <main className="dashboard-gate"><div className="dashboard-gate__card"><h1>{checking ? (fa ? 'در حال بررسی حساب…' : 'Checking your account…') : status === 503 || status >= 500 ? (fa ? 'بررسی دسترسی ممکن نشد' : 'Unable to check access') : (fa ? 'ابتدا وارد حساب شو' : 'Sign in to continue')}</h1><p>{status >= 500 ? (fa ? 'ارتباط با سرور ممکن نشد؛ دوباره تلاش کن.' : 'The server could not be reached. Please try again.') : (fa ? 'برای ادامه وارد حساب شو.' : 'Sign in to continue.')}</p><Link className="dash-button" href={status >= 500 ? "/dashboard" : "/login"}>{status >= 500 ? (fa ? 'بازگشت به پیشخوان' : 'Back to dashboard') : (fa ? 'ورود به حساب' : 'Sign in')}</Link></div></main>;
}
