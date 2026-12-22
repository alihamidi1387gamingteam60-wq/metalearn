/** Wallet entries are UTC instants; show the same Tehran time in every browser. */
export function formatWalletDate(value: string, language: 'fa' | 'en'): string {
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return language === 'fa' ? 'زمان نامشخص' : 'Time unavailable';
  const formatted = new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
    hourCycle: 'h23'
  }).format(instant);
  return `${formatted} ${language === 'fa' ? '(تهران)' : '(Tehran)'}`;
}
