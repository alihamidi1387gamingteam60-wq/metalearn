/** A provider accepting a previously generated verification code for delivery. */
export interface SmsProvider {
  sendVerificationCode(phoneE164: string, code: string): Promise<void>;
}
