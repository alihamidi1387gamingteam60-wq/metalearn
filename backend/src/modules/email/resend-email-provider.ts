import Joi from 'joi';
import { Resend } from 'resend';
import type { EmailProvider } from './email-provider.js';

type Env = Readonly<Record<string, string | undefined>>;
type Mail = { from: string; to: string[]; subject: string; text: string; replyTo?: string };
type Send = (message: Mail) => Promise<{ data: { id: string } | null; error: unknown }>;
const safeProviderNames = new Set(['validation_error', 'missing_api_key', 'restricted_api_key', 'invalid_api_key', 'invalid_from_address', 'invalid_access', 'invalid_parameter', 'invalid_region', 'missing_required_field', 'monthly_quota_exceeded', 'daily_quota_exceeded', 'rate_limit_exceeded', 'run_quota_exceeded', 'security_error', 'application_error', 'internal_server_error']);
export type ResendDiagnostic = (name: string, status?: number, detail?: string) => void;

const emailSchema = Joi.string().email({ tlds: { allow: false } }).max(254).required();

export class EmailConfigurationError extends Error {
  constructor() { super('Email provider configuration is missing or invalid.'); this.name = 'EmailConfigurationError'; }
}
export class EmailDeliveryError extends Error {
  constructor() { super('Email provider did not accept the request.'); this.name = 'EmailDeliveryError'; }
}

/** Provider acceptance does not establish delivery or ownership of an address. */
export function createResendEmailProvider(env: Env = process.env, sendOverride?: Send, diagnostic?: ResendDiagnostic): EmailProvider {
  const apiKey = env.RESEND_API_KEY?.trim() ?? '';
  const from = env.EMAIL_FROM?.trim() ?? '';
  const replyTo = env.EMAIL_REPLY_TO?.trim() || undefined;
  if (!apiKey || !from || /[\r\n]/.test(from) || (replyTo && emailSchema.validate(replyTo).error)) {
    throw new EmailConfigurationError();
  }
  const resend = sendOverride ? null : new Resend(apiKey);
  const send: Send = sendOverride ?? (async message => {
    if (!resend) throw new EmailDeliveryError();
    return resend.emails.send(message);
  });

  // Diagnostic text is local-only and may still contain sensitive details; never send it to API clients.
  function safeDetail(value: unknown, to: string, text: string): string | undefined {
    if (typeof value !== 'string' || !value) return undefined;
    let result = value;
    const code = text.match(/(?<!\d)\d{6}(?!\d)/)?.[0];
    for (const secret of [apiKey, to, from, replyTo, code].filter((v): v is string => Boolean(v))) result = result.split(secret).join('[REDACTED]');
    return result.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL]').replace(/\bre_[A-Za-z0-9_-]+/g, '[API_KEY]').replace(/[\r\n\x00-\x1f\x7f]+/g, ' ').slice(0, 1000);
  }
  async function deliver(to: string, subject: string, text: string): Promise<void> {
    if (emailSchema.validate(to).error) { diagnostic?.('invalid_recipient'); throw new EmailDeliveryError(); }
    let result: Awaited<ReturnType<Send>>;
    try { result = await send({ from, to: [to], subject, text, ...(replyTo ? { replyTo } : {}) }); }
    catch (error) { diagnostic?.('request_exception', undefined, safeDetail(error instanceof Error ? error.message : undefined, to, text)); throw new EmailDeliveryError(); }
    if (result.error || !result.data?.id) {
      // Never log the provider message or arbitrary fields: they can contain private data.
      const error = result.error && typeof result.error === 'object' ? result.error as { name?: unknown; statusCode?: unknown; message?: unknown } : undefined;
      const name = typeof error?.name === 'string' && safeProviderNames.has(error.name) ? error.name : result.error ? 'other_error' : 'empty_response';
      const status = typeof error?.statusCode === 'number' && Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode <= 599 ? error.statusCode : undefined;
      diagnostic?.(name, status, safeDetail(error?.message, to, text));
      throw new EmailDeliveryError();
    }
  }
  function validCode(code: string): void {
    if (!/^\d{6}$/.test(code)) throw new EmailDeliveryError();
  }
  return {
    async sendVerificationCode(email, code) {
      validCode(code);
      await deliver(email, 'کد تأیید ایمیل متالرن', `کد تأیید ایمیل شما: ${code}\nاگر این درخواست را ثبت نکرده‌اید، این پیام را نادیده بگیرید.`);
    },
    async sendRecoveryCode(email, code) {
      validCode(code);
      await deliver(email, 'کد بازیابی حساب متالرن', `کد بازیابی حساب شما: ${code}\nاگر این درخواست را ثبت نکرده‌اید، این پیام را نادیده بگیرید.`);
    },
    async sendPasswordChangedNotice(email) {
      await deliver(email, 'تغییر رمز حساب متالرن', 'رمز حساب متالرن شما تغییر کرد. اگر این تغییر را انجام نداده‌اید، با پشتیبانی تماس بگیرید.');
    }
  };
}
