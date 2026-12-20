import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { SmsProvider } from './sms-provider.js';

// A fixed endpoint prevents accidental disclosure of credentials to arbitrary URLs.
const PATTERN_ENDPOINT = 'https://api.iranpayamak.com/ws/v1/sms/pattern';
const TIMEOUT_MS = 10_000;

type Env = Readonly<Record<string, string | undefined>>;

type FarazConfig = Readonly<{
  apiKey: string;
  sender: string;
  pattern: string;
  variable: string;
}>;

export class SmsConfigurationError extends Error {
  constructor() {
    super('SMS provider configuration is missing or invalid.');
    this.name = 'SmsConfigurationError';
  }
}

export type SmsFailureKind = 'invalid_input' | 'http' | 'response' | 'network' | 'timeout' | 'unknown';
export class SmsDeliveryError extends Error {
  constructor(readonly kind: SmsFailureKind = 'unknown', readonly httpStatus?: number) {
    // Never propagate provider responses: they can contain personal data or secrets.
    super('SMS request could not be confirmed.');
    this.name = 'SmsDeliveryError';
  }
}

/** Initialize explicitly at application startup; incomplete configuration fails closed. */
export function createFarazSmsProvider(env: Env = process.env, fetcher: typeof fetch = fetch): SmsProvider {
  const config: FarazConfig = {
    apiKey: env.SMS_API_KEY?.trim() ?? '',
    sender: env.SMS_SENDER_ID?.trim() ?? '',
    pattern: env.SMS_PATTERN_CODE?.trim() ?? '',
    variable: env.SMS_PATTERN_VARIABLE?.trim() ?? ''
  };
  if (env.SMS_PROVIDER !== 'farazsms' || !config.apiKey || !config.sender || !config.pattern ||
      !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(config.variable) || /[\r\n]/.test(config.apiKey)) {
    throw new SmsConfigurationError();
  }

  return {
    async sendVerificationCode(phoneE164: string, code: string): Promise<void> {
      const phone = parsePhoneNumberFromString(phoneE164);
      // The documented API accepts Iranian mobile numbers as 09xxxxxxxxx.
      if (!/^\+989\d{9}$/.test(phoneE164) || !phone || phone.country !== 'IR' ||
          !phone.isValid() || phone.getType() !== 'MOBILE' || !/^\d{6}$/.test(code)) {
        throw new SmsDeliveryError('invalid_input');
      }
      const recipient = `0${phone.nationalNumber}`;
      try {
        const response = await fetcher(PATTERN_ENDPOINT, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Api-Key': config.apiKey },
          body: JSON.stringify({
            code: config.pattern,
            recipient,
            attributes: { [config.variable]: code },
            line_number: config.sender,
            number_format: 'english'
          }),
          redirect: 'error',
          signal: AbortSignal.timeout(TIMEOUT_MS)
        });
        if (!response.ok) throw new SmsDeliveryError('http', response.status);
        let result: unknown;
        try { result = await response.json(); } catch { throw new SmsDeliveryError('response'); }
        if (typeof result !== 'object' || result === null || !('status' in result) || result.status !== 'success') {
          throw new SmsDeliveryError('response');
        }
        // Acceptance is not proof of delivery or verification.
      } catch (error) {
        if (error instanceof SmsDeliveryError) throw error;
        throw new SmsDeliveryError(error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network');
      }
    }
  };
}
