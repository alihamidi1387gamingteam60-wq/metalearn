import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { SmsConfigurationError, SmsDeliveryError } from './faraz-sms-provider.js';

const ENDPOINT = 'https://api.iranpayamak.com/ws/v1/sms/pattern';
type Env = Readonly<Record<string, string | undefined>>;
export interface SecurityNoticeProvider { sendPasswordChangedNotice(phoneE164: string): Promise<void>; }

/** An approved, separate FarazSMS pattern and its exact static attributes must be configured locally. */
export function createFarazSecurityNoticeProvider(env: Env = process.env, fetcher: typeof fetch = fetch): SecurityNoticeProvider {
  const apiKey = env.SMS_API_KEY?.trim() ?? '', sender = env.SMS_SENDER_ID?.trim() ?? '';
  const pattern = env.SMS_SECURITY_PATTERN_CODE?.trim() ?? '', rawAttributes = env.SMS_SECURITY_ATTRIBUTES;
  if (env.SMS_PROVIDER !== 'farazsms' || !apiKey || !sender || !pattern || /[\r\n]/.test(apiKey) || rawAttributes === undefined || rawAttributes.length > 2048) throw new SmsConfigurationError();
  let parsed: unknown;
  try { parsed = JSON.parse(rawAttributes); } catch { throw new SmsConfigurationError(); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new SmsConfigurationError();
  const entries = Object.entries(parsed);
  if (entries.length > 20 || entries.some(([key, value]) => !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key) || typeof value !== 'string' || value.length > 100 || /[\r\n]/.test(value))) throw new SmsConfigurationError();
  const attributes = Object.fromEntries(entries) as Record<string, string>;
  return {
    async sendPasswordChangedNotice(phoneE164) {
      const phone = parsePhoneNumberFromString(phoneE164);
      if (!/^\+989\d{9}$/.test(phoneE164) || !phone || phone.country !== 'IR' || !phone.isValid() || phone.getType() !== 'MOBILE') throw new SmsDeliveryError();
      try {
        const response = await fetcher(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'Api-Key': apiKey },
          body: JSON.stringify({ code: pattern, recipient: `0${phone.nationalNumber}`, attributes, line_number: sender, number_format: 'english' }),
          redirect: 'error', signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new SmsDeliveryError();
        const result: unknown = await response.json();
        if (!result || typeof result !== 'object' || !('status' in result) || result.status !== 'success') throw new SmsDeliveryError();
      } catch { throw new SmsDeliveryError(); }
    }
  };
}
