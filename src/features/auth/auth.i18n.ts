import type { Localized } from '@/hooks/use-locale';

export const AUTH_TEXT = {
  closeModal: { fa: 'بستن پنجره', en: 'Close dialog' },
  back: { fa: 'بازگشت', en: 'Back' },
  backHome: { fa: 'بازگشت به صفحه اصلی', en: 'Back to home' },
  profileLink: { fa: 'حساب کاربری', en: 'Account' },
  signOut: { fa: 'خروج', en: 'Sign out' },
  optional: { fa: 'اختیاری', en: 'optional' },
  required: { fa: 'الزامی', en: 'required' },
  showPassword: { fa: 'نمایش رمز عبور', en: 'Show password' },
  hidePassword: { fa: 'مخفی کردن رمز عبور', en: 'Hide password' },
  submitting: { fa: 'در حال بررسی…', en: 'Please wait…' },

  fields: {
    fullName: { fa: 'نام و نام خانوادگی', en: 'Full name' },
    phone: { fa: 'شماره موبایل', en: 'Phone number' },
    email: { fa: 'ایمیل', en: 'Email' },
    emailOptional: { fa: 'ایمیل (اختیاری)', en: 'Email (optional)' },
    password: { fa: 'رمز عبور', en: 'Password' },
    confirmPassword: { fa: 'تکرار رمز عبور', en: 'Confirm password' },
    newPassword: { fa: 'رمز عبور جدید', en: 'New password' },
    confirmNewPassword: { fa: 'تکرار رمز عبور جدید', en: 'Confirm new password' },
    otp: { fa: 'کد تایید', en: 'Verification code' },
    acceptTerms: { fa: 'قوانین و مقررات را می‌پذیرم.', en: 'I accept the terms and conditions.' }
  },

  passwordRules: {
    length: { fa: '۸ تا ۱۲۸ کاراکتر', en: '8 to 128 characters' },
    upper: { fa: 'حداقل یک حرف بزرگ انگلیسی', en: 'At least one uppercase English letter' },
    lower: { fa: 'حداقل یک حرف کوچک انگلیسی', en: 'At least one lowercase English letter' },
    digit: { fa: 'حداقل یک عدد', en: 'At least one number' },
    match: { fa: 'تکرار رمز یکسان باشد', en: 'Passwords match' }
  },

  errors: {
    fullNameRequired: { fa: 'نام و نام خانوادگی را وارد کنید.', en: 'Please enter your full name.' },
    phoneRequired: { fa: 'شماره موبایل الزامی است.', en: 'Phone number is required.' },
    phoneInvalid: { fa: 'شماره موبایل معتبر وارد کنید (مثال: 09123456789).', en: 'Enter a valid phone number (e.g. 09123456789).' },
    emailRequired: { fa: 'ایمیل را وارد کنید.', en: 'Please enter your email address.' },
    emailInvalid: { fa: 'آدرس ایمیل معتبر نیست.', en: 'Enter a valid email address.' },
    passwordRequired: { fa: 'رمز عبور را وارد کنید.', en: 'Please enter your password.' },
    passwordWeak: { fa: 'همهٔ شرایط رمز عبور را رعایت کنید.', en: 'Please meet all password requirements.' },
    termsRequired: { fa: 'برای ثبت‌نام باید قوانین و مقررات را بپذیرید.', en: 'You must accept the terms and conditions.' },
    otpIncomplete: { fa: 'کد تایید ۶ رقمی را کامل وارد کنید.', en: 'Enter the full 6-digit verification code.' },
    otpInvalid: { fa: 'کد تایید واردشده نامعتبر است. دوباره تلاش کنید.', en: 'The verification code is invalid. Please try again.' }
  },

  register: {
    title: { fa: 'ساخت حساب کاربری', en: 'Create account' },
    subtitle: { fa: 'اطلاعات مورد نیاز را وارد کنید.', en: 'Enter the required details.' },
    submit: { fa: 'ادامه و دریافت کد تایید', en: 'Continue to phone verification' },
    verifyTitle: { fa: 'تایید شماره موبایل', en: 'Verify phone number' },
    verifySubtitle: { fa: 'کد ۶ رقمی ارسال‌شده به شماره زیر را وارد کنید.', en: 'Enter the 6-digit code sent to the number below.' },
    doneTitle: { fa: 'ثبت‌نام با موفقیت تکمیل شد', en: 'Registration complete' },
    doneBody: { fa: 'شماره موبایل شما تایید شد و حساب شما آماده استفاده است.', en: 'Your phone number is verified and your account is ready to use.' },
    emailPendingTitle: { fa: 'تایید ایمیل در انتظار است', en: 'Email verification pending' },
    emailPendingBody: {
      fa: 'برای ورود یا بازیابی رمز با ایمیل، لینک تایید ارسال‌شده را تایید کنید. بدون تایید ایمیل هم می‌توانید از حساب خود استفاده کنید.',
      en: 'Confirm the verification link to enable email login and recovery. You can keep using your account without verifying your email.'
    },
    noEmailNote: {
      fa: 'ایمیلی ثبت نشده است؛ هر زمان بخواهید می‌توانید از صفحه حساب کاربری ایمیل اضافه کنید.',
      en: 'No email was added. You can add one later from your account page.'
    },
    resendEmail: { fa: 'ارسال دوباره ایمیل تایید', en: 'Resend verification email' },
    resendEmailSent: { fa: 'لینک تایید دوباره ارسال شد (پیش‌نمایش رابط).', en: 'Verification email resent (UI preview).' },
    goToProfile: { fa: 'مشاهده حساب کاربری', en: 'Open account page' },
    haveAccount: { fa: 'حساب کاربری دارید؟', en: 'Already have an account?' },
    goLogin: { fa: 'ورود', en: 'Log in' }
  },

  login: {
    title: { fa: 'ورود به حساب کاربری', en: 'Log in' },
    subtitle: { fa: 'روش ورود خود را انتخاب کنید.', en: 'Choose how you want to log in.' },
    tabPhone: { fa: 'شماره موبایل', en: 'Phone number' },
    tabEmail: { fa: 'ایمیل و رمز عبور', en: 'Email & password' },
    sendCode: { fa: 'ارسال کد تایید', en: 'Send verification code' },
    submitEmail: { fa: 'ورود', en: 'Log in' },
    unverifiedTitle: { fa: 'ایمیل شما هنوز تایید نشده است', en: 'Email not verified yet' },
    unverifiedBody: {
      fa: 'ورود با ایمیل و رمز عبور فقط برای ایمیل‌های تاییدشده فعال است. می‌توانید از شماره موبایل استفاده کنید یا ایمیل تایید را دوباره بفرستید.',
      en: 'Email and password login is only available for verified email addresses. Use phone login or resend the verification email.'
    },
    resendEmail: { fa: 'ارسال دوباره ایمیل تایید', en: 'Resend verification email' },
    resendEmailSent: { fa: 'ایمیل تایید دوباره ارسال شد (پیش‌نمایش رابط).', en: 'Verification email resent (UI preview).' },
    doneTitle: { fa: 'ورود موفق', en: 'Logged in' },
    doneBody: { fa: 'به حساب کاربری خود وارد شدید.', en: 'You are now signed in to your account.' },
    forgot: { fa: 'رمز عبور را فراموش کرده‌اید؟', en: 'Forgot password?' },
    noAccount: { fa: 'حساب کاربری ندارید؟', en: 'New here?' },
    goRegister: { fa: 'ثبت‌نام', en: 'Create account' }
  },

  forgot: {
    title: { fa: 'بازیابی رمز عبور', en: 'Forgot password' },
    subtitle: { fa: 'روش بازیابی را انتخاب کنید.', en: 'Choose your recovery method.' },
    tabPhone: { fa: 'شماره موبایل', en: 'Phone number' },
    tabEmail: { fa: 'ایمیل', en: 'Email' },
    sendEmail: { fa: 'ارسال لینک بازیابی', en: 'Send reset link' },
    sendCode: { fa: 'ارسال کد تایید', en: 'Send verification code' },
    emailUnverifiedTitle: { fa: 'این ایمیل تایید نشده است', en: 'Email is not verified' },
    emailUnverifiedBody: {
      fa: 'بازیابی رمز با ایمیل فقط برای ایمیل‌های تاییدشده فعال است. از بازیابی با شماره موبایل استفاده کنید.',
      en: 'Email recovery is only available for verified email addresses. Please use phone number recovery instead.'
    },
    inboxTitle: { fa: 'صندوق ایمیل خود را بررسی کنید', en: 'Check your inbox' },
    inboxBody: {
      fa: 'اگر این ایمیل تایید شده باشد، لینک بازیابی رمز عبور برای شما ارسال می‌شود.',
      en: 'If this email address is verified, a password reset link has been sent.'
    },
    newPassTitle: { fa: 'تعیین رمز عبور جدید', en: 'Set a new password' },
    newPassSubtitle: { fa: 'شماره موبایل تایید شد. رمز عبور جدید خود را وارد کنید.', en: 'Your phone is verified. Enter your new password.' },
    savePassword: { fa: 'ثبت رمز عبور جدید', en: 'Save new password' },
    doneTitle: { fa: 'رمز عبور تغییر کرد', en: 'Password updated' },
    doneBody: { fa: 'اکنون می‌توانید با رمز عبور جدید وارد شوید.', en: 'You can now log in with your new password.' },
    backToLogin: { fa: 'بازگشت به ورود', en: 'Back to log in' }
  },

  reset: {
    title: { fa: 'بازنشانی رمز عبور', en: 'Reset password' },
    subtitle: { fa: 'رمز عبور جدید خود را انتخاب کنید.', en: 'Choose a new password for your account.' },
    submit: { fa: 'ذخیره رمز عبور', en: 'Save password' },
    invalidTitle: { fa: 'لینک بازنشانی نامعتبر یا منقضی است', en: 'Invalid or expired reset link' },
    invalidBody: { fa: 'لطفاً دوباره درخواست بازیابی رمز عبور ثبت کنید.', en: 'Please request a new password reset link.' },
    requestAgain: { fa: 'درخواست لینک جدید', en: 'Request a new link' },
    successTitle: { fa: 'رمز عبور با موفقیت بازنشانی شد', en: 'Password reset successful' },
    successBody: { fa: 'حالا می‌توانید به صفحه ورود برگردید.', en: 'You can now return to the log in screen.' },
    backToLogin: { fa: 'ورود به حساب', en: 'Go to log in' }
  },

  verifyEmail: {
    title: { fa: 'تایید ایمیل', en: 'Email verification' },
    verifyingTitle: { fa: 'در حال تایید ایمیل…', en: 'Verifying your email…' },
    verifyingBody: { fa: 'لطفاً چند لحظه صبر کنید.', en: 'Please wait a moment.' },
    successTitle: { fa: 'ایمیل شما تایید شد', en: 'Email verified' },
    successBody: { fa: 'اکنون ورود و بازیابی رمز با ایمیل برای شما فعال است.', en: 'Email login and password recovery are now enabled.' },
    expiredTitle: { fa: 'لینک تایید نامعتبر یا منقضی است', en: 'Verification link expired or invalid' },
    expiredBody: { fa: 'برای دریافت لینک جدید روی دکمهٔ زیر بزنید.', en: 'Use the button below to resend a new verification email.' },
    resend: { fa: 'ارسال دوباره ایمیل تایید', en: 'Resend verification email' },
    resendSent: { fa: 'لینک تایید جدید ارسال شد (پیش‌نمایش رابط).', en: 'A new verification link has been sent (UI preview).' },
    returnApp: { fa: 'بازگشت به برنامه', en: 'Return to application' }
  },

  otp: {
    label: { fa: 'کد تایید ۶ رقمی', en: '6-digit verification code' },
    pasteHint: { fa: 'می‌توانید کل کد ۶ رقمی را پیست کنید.', en: 'You can paste the full 6-digit code.' },
    submit: { fa: 'تایید کد', en: 'Verify code' },
    resend: { fa: 'ارسال مجدد کد', en: 'Resend code' },
    resendIn: (seconds: string): Localized => ({
      fa: `ارسال مجدد تا ${seconds} ثانیه`,
      en: `Resend in ${seconds}s`
    }),
    resent: { fa: 'کد تایید جدید ارسال شد.', en: 'A new verification code was sent.' },
    changePhone: { fa: 'تغییر شماره موبایل', en: 'Change phone number' },
    verified: { fa: 'شماره موبایل تایید شد.', en: 'Phone number verified.' }
  },

  profile: {
    title: { fa: 'حساب کاربری', en: 'Account profile' },
    subtitle: { fa: 'وضعیت تایید ایمیل و اطلاعات پایه حساب شما.', en: 'Email verification status and basic account details.' },
    signedOutNote: {
      fa: 'هنوز از طریق فرم‌های احراز هویت وارد نشده‌اید. این پیش‌نمایش وضعیت ایمیل را نمایش می‌دهد.',
      en: 'You are not signed in yet. This preview shows the email verification UI states.'
    },
    goLogin: { fa: 'ورود به حساب', en: 'Log in' },
    emailSection: { fa: 'وضعیت ایمیل', en: 'Email status' },
    noEmail: { fa: 'هنوز ایمیلی ثبت نشده است.', en: 'No email address added yet.' },
    unverified: { fa: 'تایید نشده', en: 'Not verified' },
    pending: { fa: 'در انتظار تایید', en: 'Verification pending' },
    verified: { fa: 'تایید شده', en: 'Verified' },
    addEmail: { fa: 'افزودن ایمیل', en: 'Add email' },
    saveEmail: { fa: 'ثبت ایمیل', en: 'Save email' },
    verifyNow: { fa: 'تایید ایمیل', en: 'Verify email' },
    resendLink: { fa: 'ارسال دوباره لینک تایید', en: 'Resend verification link' },
    openVerifyScreen: { fa: 'باز کردن صفحه تایید ایمیل', en: 'Open email verification screen' },
    linkSent: { fa: 'لینک تایید به ایمیل ثبت‌شده ارسال شد (پیش‌نمایش رابط).', en: 'Verification link sent to your email (UI preview).' },
    phoneLabel: { fa: 'شماره موبایل', en: 'Phone number' },
    nameLabel: { fa: 'نام', en: 'Name' }
  },

  previewHint: {
    otpInvalidTip: {
      fa: 'برای تست حالت خطا در این پیش‌نمایش، کد 000000 را وارد کنید.',
      en: 'To preview the invalid-code state, enter 000000.'
    }
  }
} as const;
