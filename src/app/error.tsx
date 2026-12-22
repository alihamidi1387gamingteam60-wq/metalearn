'use client';

import { useLocale } from '@/hooks/use-locale';
import { ErrorGame } from '@/features/error-game/ErrorGame';

export default function ErrorBoundary({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <main className="route-status route-status--with-game">
      <div className="route-status__card">
        <h1 className="route-status__title" role="alert">{fa ? 'خطایی رخ داد' : 'Something went wrong'}</h1>
        <p className="route-status__text">{fa ? 'بارگذاری این بخش با مشکل روبه‌رو شد. لطفاً دوباره تلاش کنید.' : 'This section could not be loaded. Please try again.'}</p>
        <button className="route-status__action" type="button" onClick={() => reset()}>
          {fa ? 'تلاش دوباره' : 'Try again'}
        </button>
        <ErrorGame />
      </div>
    </main>
  );
}
