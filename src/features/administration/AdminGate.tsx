'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { currentUser } from '@/features/auth/auth-api';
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
  return <main className="dashboard-gate"><div className="dashboard-gate__card"><h1>{checking ? (fa ? 'در حال بررسی حساب…' : 'Checking your account…') : status === 503 || status >= 500 ? (fa ? 'بررسی دسترسی ممکن نشد' : 'Unable to check access') : (fa ? 'دسترسی به پنل مدیریت امکان‌پذیر نیست' : 'Administration access denied')}</h1><p>{fa ? 'دسترسی این بخش در حال حاضر فقط برای مالک سایت است.' : 'This workspace is currently available only to the site owner.'}</p><Link className="dash-button" href="/dashboard">{fa ? 'بازگشت به پیشخوان' : 'Back to dashboard'}</Link></div></main>;
}
