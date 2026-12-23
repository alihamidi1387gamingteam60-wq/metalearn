'use client';

import Link from 'next/link';
import { useLocale } from '@/hooks/use-locale';
import { FullScreenError } from '@/features/error-game/FullScreenError';

export default function NotFound() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return <FullScreenError code="404"
    title={fa ? 'صفحه پیدا نشد' : 'Page not found'}
    description={fa ? 'آدرس مورد نظر در دسترس نیست.' : 'The requested page is unavailable.'}
    intro={{ playLabel: fa ? 'بریم گیم نت؟' : 'Ready for the game room?' }}
    action={<Link className="full-screen-error__action" href="/">{fa ? 'بازگشت به خانه' : 'Back to home'}</Link>}
  />;
}
