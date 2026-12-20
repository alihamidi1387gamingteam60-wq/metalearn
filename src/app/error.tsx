'use client';

export default function ErrorBoundary({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="route-status" role="alert">
      <div className="route-status__card">
        <h1 className="route-status__title">خطایی رخ داد</h1>
        <p className="route-status__text">بارگذاری این بخش با مشکل روبه‌رو شد. لطفاً دوباره تلاش کنید.</p>
        <button className="route-status__action" type="button" onClick={() => reset()}>
          تلاش دوباره
        </button>
      </div>
    </main>
  );
}
