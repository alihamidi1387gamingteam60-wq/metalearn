import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export const OTP_LENGTH = 6;
export const RESEND_COOLDOWN_SECONDS = 60;

/** Converts Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII (0-9). */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[\u06F0-\u06F9]/g, char => String(char.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, char => String(char.charCodeAt(0) - 0x0660));
}

export function normalizePhone(value: string): string {
  return toLatinDigits(value).replace(/[\s\-()]/g, '');
}

/** The current SMS provider supports Iranian mobile numbers only. */
export function isValidPhone(value: string): boolean {
  const normalized = normalizePhone(value);
  try { const phone = parsePhoneNumberFromString(normalized, 'IR'); return !!phone && phone.country === 'IR' && phone.getType() === 'MOBILE' && phone.isValid(); } catch { return false; }
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export interface PasswordChecks {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  match: boolean;
}

export function getPasswordChecks(password: string, confirmPassword: string): PasswordChecks {
  return {
    length: Array.from(password).length >= 15 && Array.from(password).length <= 128 && new TextEncoder().encode(password).length <= 512,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    match: confirmPassword.length > 0 && password === confirmPassword
  };
}

export function isPasswordChecklistComplete(checks: PasswordChecks): boolean {
  return checks.length && checks.upper && checks.lower && checks.digit && checks.match;
}

export function sanitizeOtp(value: string): string {
  return toLatinDigits(value).replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isValidOtp(value: string): boolean {
  return sanitizeOtp(value).length === OTP_LENGTH;
}

export function isValidFullName(value: string): boolean {
  const length = Array.from(value.trim()).length;
  return length > 5 && length <= 120;
}
export function validNewPassword(value: string): boolean {
  const checks = getPasswordChecks(value, value);
  return checks.length && checks.upper && checks.lower && checks.digit;
}
export type AuthLanguage = 'fa' | 'en';
export const validationMessage = {
  name: (language: AuthLanguage) => language === 'fa' ? 'نام و نام خانوادگی باید بیشتر از ۵ نویسه باشد.' : 'Name must contain more than 5 characters.',
  phone: (language: AuthLanguage) => language === 'fa' ? 'شماره موبایل معتبر وارد کنید.' : 'Enter a valid mobile number.',
  email: (language: AuthLanguage) => language === 'fa' ? 'ایمیل معتبر وارد کنید.' : 'Enter a valid email address.',
  password: (language: AuthLanguage) => language === 'fa' ? 'رمز باید ۱۵ تا ۱۲۸ نویسه و شامل حروف بزرگ و کوچک انگلیسی و عدد باشد.' : 'Use 15–128 characters including uppercase, lowercase and a number.',
  confirm: (language: AuthLanguage) => language === 'fa' ? 'تکرار رمز عبور یکسان نیست.' : 'Passwords do not match.',
  required: (language: AuthLanguage) => language === 'fa' ? 'این فیلد الزامی است.' : 'This field is required.'
};
