'use client';

import { ErrorGame } from '@/features/error-game/ErrorGame';

/** Root-layout failures have no app shell or theme, so the essential fallback is self-contained. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="fa" dir="rtl"><body style={{ margin: 0, background: '#12120e', color: '#fff', fontFamily: 'system-ui, sans-serif' }}>
    <main style={{ minHeight: '100vh', padding: '32px 18px', display: 'grid', placeItems: 'center' }}>
      <div style={{ width: 'min(420px,100%)', padding: 24, border: '1px solid #514922', borderRadius: 18, background: '#171812', textAlign: 'center', boxSizing: 'border-box' }}>
        <h1 role="alert">خطایی رخ داد</h1><p>بارگذاری سایت با مشکل روبه‌رو شد. لطفاً دوباره تلاش کنید.</p>
        <button type="button" onClick={() => reset()} style={{ padding: '10px 20px', border: '1px solid #b6a82b', borderRadius: 10, background: '#2a2817', color: '#fff', cursor: 'pointer' }}>تلاش دوباره</button>
        <ErrorGame />
      </div>
    </main>
  </body></html>;
}
