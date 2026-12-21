'use client';

import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';

/** Only the server-confirmed session profile is used; registration alone is not a login. */
export function WelcomeMessage() {
  const { isSignedIn, profile } = useAuthUI();
  const { language } = useLocale();
  if (!isSignedIn || !profile.fullName) return null;
  return <p className="hero-welcome" role="status">{language === 'fa' ? <><bdi>{profile.fullName}</bdi>، خوش اومدی!</> : <>Welcome, <bdi>{profile.fullName}</bdi>!</>}</p>;
}
