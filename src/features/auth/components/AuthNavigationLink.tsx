'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { useLocale } from '@/hooks/use-locale';

function NavigationStatus() {
  const { pending } = useLinkStatus();
  const { language } = useLocale();
  return pending ? (
    <span className="auth-navigation-status" role="status">
      {language === 'fa' ? 'در حال بارگذاری…' : 'Loading…'}
    </span>
  ) : null;
}

/** Keep the current form visible and give feedback while the next route loads. */
export function AuthNavigationLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="auth-link" href={href} prefetch>
      {children}<NavigationStatus />
    </Link>
  );
}
