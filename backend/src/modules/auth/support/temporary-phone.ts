import type { SmsProvider } from '../../sms/sms-provider.js';
/** Temporary compatibility only: this does not establish possession or send a message.
 * Replace this module and the phone-specific flow policy when real SMS is integrated. */
export const TEMPORARY_PHONE_DELIVERY_CODE = '012345';
export const TEMPORARY_PHONE_ACCEPTED_CODE = '12345';
export const temporaryPhoneProvider: SmsProvider = { async sendVerificationCode() {} };
