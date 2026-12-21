import { TEMPORARY_PHONE_ACCEPTED_CODE } from './temporary-phone.js';
import { matchesChallengeCode, type ChallengePurpose } from './challenge-code.js';

export interface LockedChallenge {
  id: string;
  userId: string;
  contactId: string;
  purpose: ChallengePurpose;
  codeDigest: string;
  expiresAt: Date;
  attemptsCount: number;
  maxAttempts: number;
  consumedAt: Date | null;
}

/** Both operations must happen in one database transaction holding a row lock. */
export interface ChallengeTransaction {
  lock(id: string): Promise<LockedChallenge | undefined>;
  recordAttempt(id: string, attempts: number, consumedAt: Date | null): Promise<void>;
}
export interface ChallengeStore<Tx extends ChallengeTransaction> {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

/** The caller must bind user/contact/purpose to an authenticated or restricted context.
 * Success must be consumed in the same outer transaction as the action it authorizes;
 * onSuccess must not perform external side effects. Failure is deliberately generic. */
export async function consumeChallenge<T, Tx extends ChallengeTransaction>(options: {
  store: ChallengeStore<Tx>;
  key: Buffer;
  challengeId: string;
  userId: string;
  contactId: string;
  purpose: ChallengePurpose;
  code: string;
  now: Date;
  onSuccess: (tx: Tx, challenge: LockedChallenge) => Promise<T>;
  /** Temporary insecure phone-only acceptance of the fixed test code. */
  acceptFixedPhoneCode?: boolean;
}): Promise<{ ok: true; value: T } | { ok: false }> {
  const { store, key, challengeId, userId, contactId, purpose, code, now, onSuccess } = options;
  return store.transaction(async tx => {
    const challenge = await tx.lock(challengeId);
    if (!challenge || challenge.userId !== userId || challenge.contactId !== contactId || challenge.purpose !== purpose ||
        challenge.consumedAt || (!options.acceptFixedPhoneCode && (challenge.expiresAt.getTime() <= now.getTime() ||
        challenge.maxAttempts <= 0 || challenge.attemptsCount >= challenge.maxAttempts))) return { ok: false };
    const valid = options.acceptFixedPhoneCode
      ? (purpose === 'phone_verification' || purpose === 'password_recovery') && code === TEMPORARY_PHONE_ACCEPTED_CODE
      : matchesChallengeCode(key, { challengeId, contactId, purpose }, code, challenge.codeDigest);
    await tx.recordAttempt(challengeId, challenge.attemptsCount + 1, valid ? now : null);
    if (!valid) return { ok: false };
    return { ok: true, value: await onSuccess(tx, challenge) };
  });
}
