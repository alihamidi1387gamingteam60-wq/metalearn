export type AuthMessageLanguage = 'fa' | 'en';
export type VerificationContext = 'registration' | 'verification';

/** Shown before submitting every locally valid registration request; it must not imply delivery or account status. */
export function registrationNextMessage(language: AuthMessageLanguage): string {
  return language === 'fa'
    ? 'اگر قبلاً حساب ساخته‌اید، می‌توانید وارد شوید یا بازیابی رمز را امتحان کنید؛ در غیر این صورت ثبت‌نام را ادامه دهید.'
    : 'If you already have an account, try signing in or recovering your password; otherwise continue registration.';
}

/** A 400 may mean an invalid code OR an unavailable registration flow; never infer account existence. */
export function verificationErrorMessage(language: AuthMessageLanguage, context: VerificationContext, status: number, stage: string): string {
  if (stage === 'request' && status === 400) {
    if (context === 'registration') return language === 'fa'
      ? 'کد معتبر نیست یا ادامه ثبت‌نام ممکن نیست. اطلاعات را بررسی کنید؛ اگر حساب دارید، ورود یا بازیابی را امتحان کنید.'
      : 'The code is invalid or registration cannot continue. Check your details; if you have an account, try signing in or recovery.';
    return language === 'fa' ? 'کد معتبر نیست یا منقضی شده است؛ دوباره تلاش کنید یا درخواست ارسال مجدد بدهید.' : 'The code is invalid or expired. Try again or request a new code.';
  }
  return language === 'fa' ? 'سرویس تأیید در دسترس نیست؛ دوباره تلاش کنید.' : 'The verification service is unavailable. Please try again.';
}
