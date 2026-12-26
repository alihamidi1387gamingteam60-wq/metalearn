export type AuthMessageLanguage = 'fa' | 'en';
export type VerificationContext = 'registration' | 'verification';

/** A 400 may mean an invalid code OR an unavailable registration flow; never infer account existence. */
export function verificationErrorMessage(language: AuthMessageLanguage, context: VerificationContext, status: number, stage: string): string {
  if (status === 429) return language === 'fa' ? 'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کنید.' : 'Too many requests. Please try again later.';
  if (stage === 'request' && status === 400) {
    if (context === 'registration') return language === 'fa'
      ? 'کد معتبر نیست یا ادامه ثبت‌نام ممکن نیست.'
      : 'The code is invalid or registration cannot continue.';
    return language === 'fa' ? 'کد معتبر نیست یا منقضی شده است؛ دوباره تلاش کنید یا درخواست ارسال مجدد بدهید.' : 'The code is invalid or expired. Try again or request a new code.';
  }
  return language === 'fa' ? 'سرویس تأیید در دسترس نیست؛ دوباره تلاش کنید.' : 'The verification service is unavailable. Please try again.';
}

/** Raised only after the backend accepts a mailbox proof and reports a conflict. */
export class EmailContactConflict extends Error {
  constructor(readonly reason: 'EMAIL_IN_USE' | 'EMAIL_UNAVAILABLE') { super('Email contact cannot be added.'); this.name = 'EmailContactConflict'; }
}
