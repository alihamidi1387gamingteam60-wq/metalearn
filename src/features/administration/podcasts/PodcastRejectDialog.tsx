'use client';
import {useLocale} from '@/hooks/use-locale';
import {AdminRejectDialog} from '../AdminReviewDialogs';

export function PodcastRejectDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:(reason:string)=>void}) {
  const {language}=useLocale(),fa=language==='fa';
  return <AdminRejectDialog busy={busy} onCancel={onCancel} onConfirm={onConfirm} labels={{
    title:fa?'رد پادکست':'Reject podcast',
    description:fa?'دلیل رد به نویسنده ارسال می‌شود. نسخهٔ ارسالی و فایل‌های اختصاصی آن حذف می‌شوند. اگر در حال رد تغییرات هستید، نسخهٔ منتشرشدهٔ قبلی باقی می‌ماند.':'The reason is sent to the author. The submitted revision and its exclusive files will be removed. If you are rejecting changes, the previously published version will remain.',
    reason:fa?'دلیل رد':'Reason for rejection',cancel:fa?'انصراف':'Cancel',confirm:fa?'رد پادکست':'Reject podcast'
  }} />;
}
