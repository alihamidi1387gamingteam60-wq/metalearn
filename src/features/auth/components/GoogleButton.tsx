'use client';
import { useLocale } from '@/hooks/use-locale';

export function GoogleButton() {
  const { language } = useLocale();
  return (
    <div className="auth-actions" style={{ marginBottom: 20 }}>
      {/* A full navigation is required for OAuth. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="auth-secondary" href="/api/v1/auth/google" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
          <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.7h11c-.5 2.5-1.9 4.6-4 6v5h6.5c3.8-3.5 6.1-8.6 6.1-14.6z"/>
          <path fill="#34A853" d="M24 44c5.4 0 9.9-1.8 13.2-4.9l-6.5-5c-1.8 1.2-4.1 1.9-6.7 1.9-5.2 0-9.7-3.5-11.3-8.3H6v5.2C9.3 39.5 16.1 44 24 44z"/>
          <path fill="#FBBC05" d="M12.7 27.7a12 12 0 0 1 0-7.4v-5.2H6a20 20 0 0 0 0 17.8z"/>
          <path fill="#EA4335" d="M24 12c2.9 0 5.5 1 7.6 3l5.7-5.7C33.9 6 29.4 4 24 4 16.1 4 9.3 8.5 6 15.1l6.7 5.2C14.3 15.5 18.8 12 24 12z"/>
        </svg>
        {language === 'fa' ? 'ادامه با گوگل' : 'Continue with Google'}
      </a>
    </div>
  );
}
