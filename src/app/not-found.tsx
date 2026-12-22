'use client';

import Link from 'next/link';
import { useLocale } from '@/hooks/use-locale';
import { ErrorGame } from '@/features/error-game/ErrorGame';

export default function NotFound() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <main className="route-status route-status--with-game">
      <div className="route-status__card">
        <h1 className="route-status__title">{fa ? 'صفحه پیدا نشد' : 'Page not found'}</h1>
        <p className="route-status__text">{fa ? 'آدرس مورد نظر در دسترس نیست.' : 'The requested page is unavailable.'}</p>
        <Link className="route-status__action" href="/">
          {fa ? 'بازگشت به صفحه اصلی' : 'Back to home'}
        </Link>
        <ErrorGame />
      </div>
    </main>
  );
}
