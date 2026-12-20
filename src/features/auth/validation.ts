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
  return /^(\+98|0098|98|0)?9\d{9}$/.test(normalized);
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
  return checks.length && checks.match;
}

export function sanitizeOtp(value: string): string {
  return toLatinDigits(value).replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isValidOtp(value: string): boolean {
  return sanitizeOtp(value).length === OTP_LENGTH;
}
