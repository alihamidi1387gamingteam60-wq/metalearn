'use client';
import {useLocale} from '@/hooks/use-locale';
import {AdminRejectDialog} from '../AdminReviewDialogs';

export function PodcastRejectDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:(reason:string,phrase:string)=>void}) {
  const {language}=useLocale(),fa=language==='fa';
  return <AdminRejectDialog busy={busy} onCancel={onCancel} onConfirm={onConfirm} labels={{
    title:fa?'رد و حذف درخواست':'Reject and delete submission',
    description:fa?'دلیل رد به نویسنده ارسال می‌شود. نسخهٔ ارسالی و فایل‌های اختصاصی آن حذف می‌شوند. اگر در حال رد تغییرات هستید، نسخهٔ منتشرشدهٔ قبلی باقی می‌ماند.':'The reason is sent to the author. The submitted revision and its exclusive files will be removed. If you are rejecting changes, the previously published version will remain.',
    reason:fa?'دلیل رد':'Reason for rejection',prompt:fa?'برای ادامه بنویس:':'Type to continue:',inputLabel:fa?'عبارت تأیید':'Confirmation phrase',phrase:'رد درخواست',cancel:fa?'انصراف':'Cancel',confirm:fa?'ثبت':'Confirm'
  }} />;
}
