import { randomUUID } from 'node:crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { TokenLifetimes } from '../../../config/token-lifetimes.js';
import { AccountSuspendedError, issueGoogleSessionInTransaction, type NewSession } from '../repositories/session-store.js';

interface ContactOwner extends RowDataPacket { user_id: string; }
interface Account extends RowDataPacket { account_status: string; }
interface Contact extends RowDataPacket { verified_at: Date | null; }
interface Linked extends RowDataPacket { user_id: string; provider_subject: Buffer; }

/** The caller must provide a Google-authoritative verified Gmail and a validated subject.
 * Link, identity rechecks and session issuance are part of the caller's transaction. */
export async function linkVerifiedGoogleAccount(
  db: PoolConnection, gmail: string, subject: string, now: Date, lifetimes: TokenLifetimes
): Promise<{ kind: 'not_found' | 'blocked' } | { kind: 'linked'; session: NewSession }> {
  const [owners] = await db.execute<ContactOwner[]>("SELECT user_id FROM user_contacts WHERE type = 'email' AND normalized_value = ? LIMIT 1", [Buffer.from(gmail)]);
  const candidate = owners[0];
  if (!candidate) return { kind: 'not_found' };
  // Lock the account first, then revalidate the exact contact under lock.
  const [users] = await db.execute<Account[]>('SELECT account_status FROM users WHERE id = ? FOR UPDATE', [candidate.user_id]);
  const [contacts] = await db.execute<Contact[]>("SELECT verified_at FROM user_contacts WHERE user_id = ? AND type = 'email' AND normalized_value = ? FOR UPDATE", [candidate.user_id, Buffer.from(gmail)]);
  if (!contacts[0]?.verified_at) return { kind: 'blocked' };
  if (users[0]?.account_status === 'suspended') throw new AccountSuspendedError();
  if (users[0]?.account_status !== 'active') return { kind: 'blocked' };
  // Do not transfer a subject or silently attach a different Google identity to this account.
  const [linked] = await db.execute<Linked[]>("SELECT user_id, provider_subject FROM external_identities WHERE user_id = ? AND provider = 'google' FOR UPDATE", [candidate.user_id]);
  if (linked.some(row => !row.provider_subject.equals(Buffer.from(subject)))) return { kind: 'blocked' };
  const [subjectRows] = await db.execute<Linked[]>("SELECT user_id, provider_subject FROM external_identities WHERE provider = 'google' AND provider_subject = ? FOR UPDATE", [Buffer.from(subject)]);
  if (subjectRows[0] && subjectRows[0].user_id !== candidate.user_id) return { kind: 'blocked' };
  if (!subjectRows[0]) await db.execute("INSERT INTO external_identities (id, user_id, provider, provider_subject, provider_email, provider_email_verified) VALUES (?, ?, 'google', ?, ?, ?)", [randomUUID(), candidate.user_id, Buffer.from(subject), gmail, true]);
  return { kind: 'linked', session: await issueGoogleSessionInTransaction(db, candidate.user_id, subject, now, lifetimes) };
}
