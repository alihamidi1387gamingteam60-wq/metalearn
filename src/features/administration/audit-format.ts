import { formatStoredDateTime } from '@/lib/date/format-stored-date-time';

export type AuditSummary = { id:string; action:string; createdAt:string };
export type AuditDetail = AuditSummary & { actorId:string; targetId:string; actorName:string; targetName:string; reason:string|null; changes:unknown };
const titles:Record<string,[string,string]> = {
  admin_appointed:['انتصاب ادمین','Administrator appointed'],
  admin_removed:['حذف نقش ادمین','Administrator role removed'],
  admin_permissions_changed:['تغییر مجوزها','Permissions changed'],
  account_activated:['فعال‌سازی حساب','Account activated'],
  account_suspended:['غیرفعال‌سازی حساب','Account suspended'],
  session_revoked:['بستن نشست کاربر','User session signed out']
};
export function auditTitle(action:string, fa:boolean) { return titles[action]?.[fa?0:1] ?? (fa?'عملیات ثبت‌شده':'Recorded action'); }
/** Audit DATETIME is a database wall-clock value, not an ISO instant. */
export function auditDate(value:string, fa:boolean) { return formatStoredDateTime(value, fa?'fa':'en', 'long'); }
