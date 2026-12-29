'use client';
import {useLocale} from '@/hooks/use-locale';
import {AdminApproveDialog} from '../AdminReviewDialogs';

export function PodcastApproveDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';
  return <AdminApproveDialog busy={busy} onCancel={onCancel} onConfirm={onConfirm} labels={{
    title:fa?'تأیید و انتشار پادکست':'Approve and publish podcast',
    description:fa?'این نسخه پس از تأیید منتشر می‌شود و از لیست انتظار خارج خواهد شد.':'This revision will be published and removed from the review queue.',
    prompt:fa?'برای ادامه بنویس:':'Type to continue:',phrase:'تایید',inputLabel:fa?'عبارت تأیید':'Confirmation phrase',
    cancel:fa?'انصراف':'Cancel',confirm:fa?'تأیید و انتشار':'Approve and publish'
  }} />;
}
