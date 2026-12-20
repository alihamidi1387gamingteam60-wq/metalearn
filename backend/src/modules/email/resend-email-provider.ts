import Joi from 'joi';
import { Resend } from 'resend';
import type { EmailProvider } from './email-provider.js';

type Env = Readonly<Record<string, string | undefined>>;
type Mail = { from: string; to: string[]; subject: string; text: string; replyTo?: string };
type Send = (message: Mail) => Promise<{ data: { id: string } | null; error: unknown }>;
const emailSchema = Joi.string().email({ tlds: { allow: false } }).max(254).required();

export class EmailConfigurationError extends Error {
  constructor() { super('Email provider configuration is missing or invalid.'); this.name = 'EmailConfigurationError'; }
}
export class EmailDeliveryError extends Error {
  constructor() { super('Email provider did not accept the request.'); this.name = 'EmailDeliveryError'; }
}

/** Provider acceptance does not establish delivery or ownership of an address. */
export function createResendEmailProvider(env: Env = process.env, sendOverride?: Send): EmailProvider {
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

  async function deliver(to: string, subject: string, text: string): Promise<void> {
    if (emailSchema.validate(to).error) throw new EmailDeliveryError();
    try {
      const result = await send({ from, to: [to], subject, text, ...(replyTo ? { replyTo } : {}) });
      if (result.error || !result.data?.id) throw new EmailDeliveryError();
    } catch {
      // Provider messages may include addresses, credentials or request bodies.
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
