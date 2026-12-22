'use client';

import { useEffect, useState } from 'react';
import { FullScreenError } from '@/features/error-game/FullScreenError';
import { useLocale } from '@/hooks/use-locale';
import { siteReachable, watchRecovery } from './connectivity';

export function OfflineScreen({ onRecovery, autoRecover = true }: { onRecovery: () => void; autoRecover?: boolean }) {
  const { language } = useLocale();
  const fa = language === 'fa';
  const [checking, setChecking] = useState(false);
  useEffect(() => autoRecover ? watchRecovery(onRecovery) : undefined, [autoRecover, onRecovery]);
  async function retry() {
    if (checking) return;
    setChecking(true);
    if (await siteReachable()) onRecovery();
    else setChecking(false);
  }
  return <FullScreenError code="" title={fa ? 'ارتباط با سایت قطع شده' : 'Connection interrupted'}
    description={fa ? 'پس از برقراری ارتباط، به صفحه موردنظرت برمی‌گردی. تا آن موقع یک بازی انتخاب کن.' : 'We will return you to your page when the connection is restored. Choose a game while you wait.'}
    intro={{ playLabel: '', chooseDirect: true }}
    action={<button className="full-screen-error__action" type="button" onClick={retry} disabled={checking}>{checking ? (fa ? 'در حال بررسی…' : 'Checking…') : (fa ? 'بررسی دوباره اتصال' : 'Retry connection')}</button>}
  />;
}
