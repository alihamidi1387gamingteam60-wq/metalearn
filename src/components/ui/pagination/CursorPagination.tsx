'use client';
import { useLocale } from '@/hooks/use-locale';

type Props = { index: number; hasNext: boolean; busy: boolean; onPrevious: () => void; onNext: () => void; label: string; className: string };
/** Shared cursor pagination controls; callers own loading, cursors and cached pages. */
export function CursorPagination({ index, hasNext, busy, onPrevious, onNext, label, className }: Props) {
  const { language } = useLocale(); const fa = language === 'fa';
  if (index === 0 && !hasNext) return null;
  return <nav className={className} aria-label={label}>
    <button type="button" disabled={busy || index === 0} onClick={onPrevious}>{fa ? 'قبلی' : 'Previous'}</button>
    <span aria-live="polite">{fa ? 'صفحه' : 'Page'} {new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(index + 1)}</span>
    <button type="button" disabled={busy || !hasNext} onClick={onNext}>{fa ? 'بعدی' : 'Next'}</button>
  </nav>;
}
