import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export type ChallengePurpose = 'phone_verification' | 'email_verification' | 'password_recovery';
export interface ChallengeBinding {
  challengeId: string;
  contactId: string;
  purpose: ChallengePurpose;
}

/** Input is a canonical base64 encoding of at least 32 random bytes. */
export function readChallengeKey(encoded: string | undefined): Buffer {
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('OTP_HMAC_SECRET must be a base64 key of at least 32 bytes.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('OTP_HMAC_SECRET must be a base64 key of at least 32 bytes.');
  return key;
}

/** Generate independently for each challenge. Never log or persist the returned code. */
export function generateChallengeCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function digestChallengeCode(key: Buffer, binding: ChallengeBinding, code: string): string {
  if (key.length < 32 || !binding.challengeId || !binding.contactId || !/^\d{6}$/.test(code)) throw new Error('Invalid challenge input.');
  // A structured message provides unambiguous purpose, challenge and contact binding.
  return createHmac('sha256', key).update(JSON.stringify(['metalearn-otp-v1', binding.challengeId, binding.contactId, binding.purpose, code]), 'utf8').digest('hex');
}

export function matchesChallengeCode(key: Buffer, binding: ChallengeBinding, code: string, expectedDigest: string): boolean {
  if (!/^\d{6}$/.test(code) || !/^[0-9a-f]{64}$/.test(expectedDigest)) return false;
  const actual = Buffer.from(digestChallengeCode(key, binding, code), 'hex');
  return timingSafeEqual(actual, Buffer.from(expectedDigest, 'hex'));
}
