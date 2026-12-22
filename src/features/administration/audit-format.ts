export type AuditSummary = { id:string; actorId:string; targetId:string; actorName:string; targetName:string; action:string; createdAt:string };
export type AuditDetail = AuditSummary & { reason:string|null; changes:unknown };
const titles:Record<string,[string,string]> = {
  admin_appointed:['انتصاب ادمین','Administrator appointed'],
  admin_removed:['حذف نقش ادمین','Administrator role removed'],
  admin_permissions_changed:['تغییر مجوزها','Permissions changed'],
  account_activated:['فعال‌سازی حساب','Account activated'],
  account_suspended:['غیرفعال‌سازی حساب','Account suspended']
};
export function auditTitle(action:string, fa:boolean) { return titles[action]?.[fa?0:1] ?? (fa?'عملیات ثبت‌شده':'Recorded action'); }
export function auditDate(value:string, fa:boolean) { return `${new Date(value).toLocaleString(fa?'fa-IR':'en-US',{timeZone:'Asia/Tehran'})} ${fa?'(تهران)':'(Tehran)'}`; }
