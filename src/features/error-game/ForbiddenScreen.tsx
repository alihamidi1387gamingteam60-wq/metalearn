'use client';

import Link from 'next/link';
import { useLocale } from '@/hooks/use-locale';
import { FullScreenError } from './FullScreenError';

/** Presentation only: authorization must already have been checked by the server. */
export function ForbiddenScreen() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return <FullScreenError
    code="403"
    title={fa ? 'اینجا مناسب تو نیست، برو بازیت رو انجام بده!' : 'This place isn’t for you. Go play a game!'}
    description={fa ? 'برای مشاهدهٔ این بخش مجوز لازم را نداری.' : 'You do not have permission to view this area.'}
    intro={{ playLabel: '', chooseDirect: true }}
    action={<Link className="full-screen-error__action" href="/dashboard">{fa ? 'بازگشت به پیشخوان' : 'Back to dashboard'}</Link>}
  />;
}
