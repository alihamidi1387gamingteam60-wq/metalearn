'use client';

import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, FormEvent, KeyboardEvent } from 'react';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { EmailContactConflict, verificationErrorMessage, type VerificationContext } from '@/features/auth/auth-messages';
import { AuthApiError } from '@/features/auth/auth-api';
import { OTP_LENGTH, RESEND_COOLDOWN_SECONDS, sanitizeOtp } from '@/features/auth/validation';
import { useLocale, type Localized } from '@/hooks/use-locale';

export interface PhoneOtpStepProps {
  phone: string;
  contactType?: 'phone' | 'email';
  verificationContext?: VerificationContext;
  submitLabel?: string;
  onVerified: () => void;
  onVerifyCode?: (code: string) => Promise<void>;
  onResendCode?: () => Promise<void>;
  onChangePhone?: () => void;
}

/**
 * Reusable phone or email OTP verification component used across Registration,
 * Phone Login, and Phone Password Recovery. Supports single-digit typing,
 * keyboard navigation, full code pasting, Persian/Arabic digit normalization,
 * resend countdown, loading, invalid, and success states.
 */
export function PhoneOtpStep({ phone, contactType = 'phone', verificationContext = 'verification', submitLabel, onVerified, onChangePhone, onVerifyCode, onResendCode }: PhoneOtpStepProps) {
  const { language } = useLocale();
  const phoneCode = contactType === 'phone';
  const codeLength = phoneCode ? 5 : OTP_LENGTH;
  const codeLabel = phoneCode ? (language === 'fa' ? 'کد تایید ۵ رقمی' : '5-digit verification code') : AUTH_TEXT.otp.label[language];
  const [code, setCode] = useState('');
  const [error, setError] = useState<Localized | null>(null);
  const [edited, setEdited] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resentNotice, setResentNotice] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    inputRefs.current[0]?.focus();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0 || verified) return;
    const timer = window.setInterval(() => {
      setSecondsLeft(previous => (previous <= 1 ? 0 : previous - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft, verified]);

  const digits = Array.from({ length: codeLength }, (_, index) => code[index] ?? '');
  const formattedSeconds = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'fa-IR').format(secondsLeft);
  const canSubmit = code.length === codeLength && /^\d+$/.test(code);

  function updateDigit(index: number, raw: string) {
    if (submitting || verified) return;
    setEdited(true);
    const cleaned = sanitizeOtp(raw).slice(0, codeLength);
    setError(null);
    setResentNotice(false);

    if (cleaned.length > 1) {
      // Handles mobile SMS autofill or multi-character input cleanly.
      setCode(cleaned);
      const targetIndex = Math.min(codeLength - 1, cleaned.length - 1);
      inputRefs.current[targetIndex]?.focus();
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = cleaned;
    setCode(nextDigits.join(''));
    if (cleaned && index < codeLength - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < codeLength - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    if (submitting || verified) return;
    setEdited(true);
    const pasted = sanitizeOtp(event.clipboardData.getData('text')).slice(0, codeLength);
    if (!pasted) return;
    setError(null);
    setResentNotice(false);
    setCode(pasted);
    const focusIndex = Math.min(codeLength - 1, pasted.length - 1);
    inputRefs.current[focusIndex]?.focus();
  }

  async function handleResend() {
    if (secondsLeft > 0 || submitting || verified) return;
    setError(null); setSubmitting(true);
    try {
      if (!onResendCode) throw new Error('not available');
      await onResendCode();
      if (!mountedRef.current) return;
      setCode(''); setEdited(false); setSecondsLeft(RESEND_COOLDOWN_SECONDS); setResentNotice(true);
      showToast({ fa: 'درخواست ثبت شد.', en: 'Request received.' }, 'info');
      inputRefs.current[0]?.focus();
    } catch {
      if (mountedRef.current) { const message = { fa: 'ارسال مجدد در دسترس نیست؛ دوباره تلاش کنید.', en: 'Resending is unavailable. Please try again.' }; setError(message); showToast(message, 'error'); }
    } finally { if (mountedRef.current) setSubmitting(false); }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || verified) return;

    const normalized = sanitizeOtp(code);
    if (normalized.length !== codeLength || !/^\d+$/.test(normalized)) {
      setError(AUTH_TEXT.errors.otpIncomplete);
      return;
    }

    setSubmitting(true); setError(null);
    try {
      if (!onVerifyCode) throw new Error('not available');
      await onVerifyCode(normalized);
      if (!mountedRef.current) return;
      setVerified(true); onVerified();
    } catch (failure) {
      if (mountedRef.current) {
        const status = failure instanceof AuthApiError ? failure.status : 0;
        const stage = failure instanceof AuthApiError ? failure.stage : 'unknown';
        const message = failure instanceof EmailContactConflict
          ? failure.reason === 'EMAIL_IN_USE'
            ? { fa: 'این ایمیل به حساب دیگری متصل است. برای دسترسی به آن حساب وارد شوید یا از بازیابی حساب استفاده کنید.', en: 'This email is linked to another account. Sign in to that account or use account recovery.' }
            : { fa: 'این ایمیل به حساب فعلی اضافه نشد. اطلاعات حساب خود را بررسی کنید.', en: 'This email could not be added to this account. Check your account details.' }
          : { fa: verificationErrorMessage('fa', verificationContext, status, stage), en: verificationErrorMessage('en', verificationContext, status, stage) };
        setError(message);
        showToast(message, 'error');
      }
    } finally { if (mountedRef.current) setSubmitting(false); }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="auth-header" style={{ marginBottom: 8 }}>
        <span className="auth-otp__phone-chip" dir="ltr">
          <Icon name={contactType === 'email' ? 'mail' : 'phone'} />
          <span>{phone}</span>
        </span>
      </div>

      <div className="auth-field">
        <span className="visually-hidden" id="otp-group-label">
          {codeLabel}
        </span>
        <div className="auth-otp__boxes" style={{ gridTemplateColumns: `repeat(${codeLength}, minmax(0, 1fr))` }} role="group" aria-labelledby="otp-group-label" aria-describedby={error || (edited && !canSubmit) ? "otp-error" : undefined}>
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={element => {
                inputRefs.current[index] = element;
              }}
              className="auth-otp__digit"
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={codeLength}
              value={digit}
              onChange={event => updateDigit(index, event.target.value)}
              onKeyDown={event => handleKeyDown(index, event)}
              onPaste={handlePaste}
              aria-label={`${codeLabel} ${index + 1}`}
              disabled={submitting || verified}
            />
          ))}
        </div>
        <p className="auth-hint">{phoneCode ? (language === 'fa' ? 'در حال حاضر پیامکی ارسال نمی‌شود.' : 'No SMS is currently sent.') : AUTH_TEXT.otp.pasteHint[language]}</p>
        {error || (edited && !canSubmit) ? (
          <p className="auth-field__error" id="otp-error" role="alert">
            {error?.[language] || (phoneCode ? (language === 'fa' ? 'کد آزمایشی ۵ رقمی را کامل وارد کنید.' : 'Enter the 5-digit test code.') : AUTH_TEXT.errors.otpIncomplete[language])}
          </p>
        ) : null}
      </div>

      {verified ? (
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="check" />
            <span>{AUTH_TEXT.otp.verified[language]}</span>
          </div>
        </div>
      ) : null}

      {resentNotice && !error && !verified ? (
        <div className="auth-banner auth-banner--accent" role="status">
          <div className="auth-banner__head">
            <Icon name="check" />
            <span>{phoneCode ? (language === 'fa' ? 'پیامکی ارسال نشد.' : 'No SMS was sent.') : (language === 'fa' ? 'درخواست ارسال مجدد ثبت شد. ایمیل خود را بررسی کنید.' : 'Resend requested. Check your email.')}</span>
          </div>
        </div>
      ) : null}

      <button className="auth-submit" type="submit" disabled={!canSubmit || submitting || verified} aria-busy={submitting}>
        {submitting ? AUTH_TEXT.submitting[language] : submitLabel ?? AUTH_TEXT.otp.submit[language]}
      </button>

      <div className="auth-otp__meta">
        {secondsLeft > 0 ? (
          <span aria-live="polite">{AUTH_TEXT.otp.resendIn(formattedSeconds)[language]}</span>
        ) : (
          <button className="auth-link" type="button" onClick={handleResend} disabled={submitting || verified}>
            {AUTH_TEXT.otp.resend[language]}
          </button>
        )}
        {onChangePhone ? (
          <button className="auth-link" type="button" onClick={onChangePhone} disabled={submitting || verified}>
            {contactType === 'email' ? (language === 'fa' ? 'تغییر ایمیل' : 'Change email') : AUTH_TEXT.otp.changePhone[language]}
          </button>
        ) : null}
      </div>


    </form>
  );
}
