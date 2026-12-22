import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DEFAULT_TOKEN_LIFETIMES, type TokenLifetimes } from '../../../config/token-lifetimes.js';
import * as oidc from 'openid-client';
import { linkVerifiedGoogleAccount } from './google-account-link.js';
import { classifyRegistrationError } from '../support/registration-diagnostic.js';
import { requiredEmailSchema, optionalEmailSchema } from '../validators/email-address-validators.js';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';
import { issueGoogleSession, issueGoogleSessionInTransaction, type NewSession } from '../repositories/session-store.js';

const hash = (value: string) => createHash('sha256').update(value, 'ascii').digest();
const validToken = (value: string) => /^[A-Za-z0-9_-]{43}$/.test(value);
interface FlowRow extends RowDataPacket { nonce: string; code_verifier: string; }
interface IdentityRow extends RowDataPacket { user_id: string; }
interface PendingRow extends RowDataPacket { subject: Buffer; display_name: string; email: string | null; email_verified: boolean | null; }
export interface GoogleClaims { sub: string; name?: string; email?: string; email_verified?: boolean; }
/** Only Google-authoritative, verified Gmail is eligible for automatic verified contact creation. */
export function verifiedGoogleGmail(email: string | null, verified: boolean | number | null): string | null {
  if (verified !== true && verified !== 1) return null;
  const value = email?.trim().toLowerCase() ?? '';
  if (!value.endsWith('@gmail.com') || requiredEmailSchema.validate(value).error) return null;
  return value;
}
interface ExistingEmail extends RowDataPacket { id: string; normalized_value: Buffer; verified_at: Date | null; }
/** Refresh an existing Google account's authoritative Gmail without merging or moving contacts. */
export async function attachVerifiedGoogleGmail(pool: Pool, userId: string, email: string | null, verified: boolean | number | null): Promise<void> {
  const gmail = verifiedGoogleGmail(email, verified); if (!gmail) return;
  const now = new Date(), connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    try {
      const [users] = await connection.execute<RowDataPacket[]>("SELECT id FROM users WHERE id = ? AND account_status = 'active' FOR UPDATE", [userId]);
      if (!users[0]) { await connection.rollback(); return; }
      const [contacts] = await connection.execute<ExistingEmail[]>("SELECT id, normalized_value, verified_at FROM user_contacts WHERE user_id = ? AND type = 'email' FOR UPDATE", [userId]);
      if (!contacts.length) await connection.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at, is_primary) VALUES (?, ?, 'email', ?, ?, ?, 1)", [randomUUID(), userId, gmail, Buffer.from(gmail), now]);
      else if (contacts.length === 1 && !contacts[0].verified_at && contacts[0].normalized_value.equals(Buffer.from(gmail))) await connection.execute('UPDATE user_contacts SET verified_at = ?, updated_at = ? WHERE id = ? AND user_id = ?', [now, now, contacts[0].id, userId]);
      await connection.commit();
    } catch (error) { try { await connection.rollback(); } catch {} if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return; throw error; }
  } finally { connection.release(); }
}
export interface GoogleProvider {
  authorization(state: string, nonce: string, verifier: string): Promise<string>;
  exchange(callback: URL, state: string, nonce: string, verifier: string): Promise<GoogleClaims>;
}
export interface GoogleService {
  start(ip: string): Promise<{ token: string; url: string } | null>;
  callback(token: string, state: string, query: URLSearchParams): Promise<NewSession | { pendingToken: string } | null>;
  complete(token: string, termsAccepted: boolean): Promise<NewSession | null>;
}

/** Only the fixed Google issuer is discovered; user input cannot select the issuer or callback. */
export async function createGoogleProvider(clientId: string, clientSecret: string, redirectUri: string): Promise<GoogleProvider> {
  if (!clientId || !clientSecret) throw new Error('Google OAuth configuration missing.');
  const config = await oidc.discovery(new URL('https://accounts.google.com'), clientId, clientSecret);
  oidc.enableNonRepudiationChecks(config); // Validate JWS signatures against Google's JWKS.
  return {
    async authorization(state, nonce, verifier) {
      const challenge = await oidc.calculatePKCECodeChallenge(verifier);
      return oidc.buildAuthorizationUrl(config, { redirect_uri: redirectUri, scope: 'openid email profile', state, nonce, code_challenge: challenge, code_challenge_method: 'S256' }).href;
    },
    async exchange(callback, state, nonce, verifier) {
      const tokens = await oidc.authorizationCodeGrant(config, callback, { expectedState: state, expectedNonce: nonce, pkceCodeVerifier: verifier, idTokenExpected: true });
      const claims = tokens.claims();
      if (!claims || typeof claims.sub !== 'string' || !claims.sub || Buffer.byteLength(claims.sub) > 255) throw new Error('Invalid Google identity.');
      return { sub: claims.sub, ...(typeof claims.name === 'string' ? { name: claims.name } : {}), ...(typeof claims.email === 'string' ? { email: claims.email } : {}), ...(typeof claims.email_verified === 'boolean' ? { email_verified: claims.email_verified } : {}) };
    }
  };
}

/** Only classify allowlisted error codes. Never log raw errors, provider bodies or token responses. */
export function classifyGoogleExchangeError(error: unknown): string {
  if (error instanceof oidc.ResponseBodyError) {
    const allowed = new Set(['invalid_client', 'invalid_grant', 'invalid_request', 'unauthorized_client', 'access_denied']);
    return allowed.has(error.error) ? `oauth_${error.error}` : 'oauth_response_error';
  }
  const codes: Record<string, string> = {
    OAUTH_TIMEOUT: 'timeout', OAUTH_ABORT: 'aborted',
    OAUTH_JWT_TIMESTAMP_CHECK_FAILED: 'token_time_invalid',
    OAUTH_JWT_CLAIM_COMPARISON_FAILED: 'token_claim_mismatch',
    OAUTH_KEY_SELECTION_FAILED: 'signing_key_unavailable',
    OAUTH_INVALID_RESPONSE: 'invalid_provider_response',
    OAUTH_RESPONSE_IS_NOT_JSON: 'invalid_provider_response',
    OAUTH_RESPONSE_IS_NOT_CONFORM: 'unexpected_http_response',
    OAUTH_PARSE_ERROR: 'invalid_provider_response',
    UND_ERR_CONNECT_TIMEOUT: 'network_timeout', ETIMEDOUT: 'network_timeout',
    ENOTFOUND: 'network_dns', EAI_AGAIN: 'network_dns',
    ECONNREFUSED: 'network_connection', ECONNRESET: 'network_connection',
    UND_ERR_SOCKET: 'network_connection'
  };
  let current = error;
  for (let i = 0; i < 4 && current !== null && typeof current === 'object'; i += 1) {
    const item = current as { code?: unknown; cause?: unknown };
    if (typeof item.code === 'string' && Object.hasOwn(codes, item.code)) return codes[item.code];
    current = item.cause;
  }
  return 'unclassified';
}

/** Extract only an HTTP status from a nested response; never expose its URL, headers or body. */
export function googleExchangeHttpStatus(error: unknown): number | undefined {
  let current = error;
  for (let i = 0; i < 4 && current !== null && typeof current === 'object'; i += 1) {
    if (current instanceof Response) return current.status >= 100 && current.status <= 599 ? current.status : undefined;
    const item = current as { cause?: unknown; response?: unknown };
    if (item.response instanceof Response && item.response.status >= 100 && item.response.status <= 599) return item.response.status;
    current = item.cause;
  }
  return undefined;
}

/** Classify only known public Google endpoints; do not log raw URLs or response details. */
export function googleExchangeEndpoint(error: unknown): 'google_keys' | 'google_token' | 'other_endpoint' | 'unknown_endpoint' {
  let current = error;
  for (let i = 0; i < 4 && current !== null && typeof current === 'object'; i += 1) {
    const item = current as { cause?: unknown; response?: unknown };
    const response = current instanceof Response ? current : item.response instanceof Response ? item.response : undefined;
    if (response) {
      if (!response.url) return 'unknown_endpoint';
      try {
        const url = new URL(response.url);
        if (url.origin === 'https://www.googleapis.com' && ['/oauth2/v3/certs', '/oauth2/v1/certs'].includes(url.pathname)) return 'google_keys';
        if (url.origin === 'https://oauth2.googleapis.com' && url.pathname === '/token') return 'google_token';
        return 'other_endpoint';
      } catch { return 'unknown_endpoint'; }
    }
    current = item.cause;
  }
  return 'unknown_endpoint';
}

export type GoogleCompleteStage = 'complete_connection' | 'complete_begin' | 'complete_lookup' | 'complete_link_existing' | 'complete_user' | 'complete_identity' | 'complete_role' | 'complete_contact' | 'complete_pending_delete' | 'complete_session' | 'complete_session_identity_check' | 'complete_session_insert' | 'complete_session_refresh_insert' | 'complete_commit';
export type GoogleDiagnostic = GoogleCompleteStage | 'complete_invalid_token' | 'complete_pending_missing' | 'complete_committed' | 'complete_cookie_issue' | 'complete_bad_request' | 'missing_flow_cookie' | 'invalid_callback' | 'provider_denied' | 'flow_missing_or_expired' | 'flow_database' | 'token_exchange' | 'identity_lookup' | 'link_existing' | 'link_blocked' | 'identity_create' | 'session_issue' | 'invalid_identity';
export function createGoogleService(pool: Pool, rateKey: Buffer, provider: GoogleProvider, callbackUrl: string, diagnostic?: (reason: GoogleDiagnostic, detail?: string, httpStatus?: number, endpoint?: 'google_keys' | 'google_token' | 'other_endpoint' | 'unknown_endpoint') => void, lifetimes: TokenLifetimes = DEFAULT_TOKEN_LIFETIMES): GoogleService {
  if (rateKey.length < 32) throw new Error('Invalid Google rate key.');
  const fixedCallback = new URL(callbackUrl);
  if (fixedCallback.username || fixedCallback.password || fixedCallback.search || fixedCallback.hash || !['http:', 'https:'].includes(fixedCallback.protocol)) throw new Error('Invalid Google callback URL.');
  return {
    async start(ip) {
      const now = new Date();
      if (!await consumeRateLimit({ pool, key: rateKey, scope: 'google-ip', identifier: ip, max: 30, windowMs: 900000, now })) return null;
      const token = randomBytes(32).toString('base64url'), state = oidc.randomState(), nonce = oidc.randomNonce(), verifier = oidc.randomPKCECodeVerifier();
      const url = await provider.authorization(state, nonce, verifier);
      await pool.execute('INSERT INTO google_oauth_flows (token_hash, state_hash, nonce, code_verifier, expires_at) VALUES (?, ?, ?, ?, ?)', [hash(token), hash(state), nonce, verifier, new Date(now.getTime() + 600000)]);
      return { token, url };
    },
    async callback(token, state, query) {
      if (!validToken(token)) { diagnostic?.('missing_flow_cookie'); return null; }
      if (query.has('error')) { diagnostic?.('provider_denied'); return null; }
      if (!validToken(state) || query.getAll('state').length !== 1 || query.get('state') !== state || query.getAll('code').length !== 1 || !query.get('code')) { diagnostic?.('invalid_callback'); return null; }
      let stage: GoogleDiagnostic = 'flow_database';
      try {
        const now = new Date(), connection = await pool.getConnection();
        let flow: FlowRow | undefined;
        try {
          await connection.beginTransaction();
          try {
            const [rows] = await connection.execute<FlowRow[]>('SELECT nonce, code_verifier FROM google_oauth_flows WHERE token_hash = ? AND state_hash = ? AND consumed_at IS NULL AND expires_at > ? FOR UPDATE', [hash(token), hash(state), now]);
            flow = rows[0];
            if (!flow) { await connection.rollback(); diagnostic?.('flow_missing_or_expired'); return null; }
            await connection.execute("UPDATE google_oauth_flows SET consumed_at = ?, nonce = '', code_verifier = '' WHERE token_hash = ?", [now, hash(token)]);
            await connection.commit();
          } catch (error) { try { await connection.rollback(); } catch { /* Preserve failure. */ } throw error; }
        } finally { connection.release(); }
        const callback = new URL(fixedCallback); callback.search = query.toString();
        stage = 'token_exchange';
        const claims = await provider.exchange(callback, state, flow.nonce, flow.code_verifier);
        if (!claims.sub || Buffer.byteLength(claims.sub) > 255) { diagnostic?.('invalid_identity'); return null; }
        stage = 'identity_lookup';
        const [existing] = await pool.execute<IdentityRow[]>("SELECT user_id FROM external_identities WHERE provider = 'google' AND provider_subject = ? LIMIT 1", [Buffer.from(claims.sub)]);
        let userId = existing[0]?.user_id;
        if (!userId) {
          const gmail = verifiedGoogleGmail(claims.email ?? null, claims.email_verified ?? null);
          if (gmail) {
            stage = 'link_existing';
            const db = await pool.getConnection();
            try {
              await db.beginTransaction();
              try {
                const linked = await linkVerifiedGoogleAccount(db, gmail, claims.sub, new Date(), lifetimes);
                if (linked.kind === 'linked') { await db.commit(); return linked.session; }
                await db.rollback();
                if (linked.kind === 'blocked') { diagnostic?.('link_blocked'); return null; }
              } catch (error) { try { await db.rollback(); } catch { /* Preserve failure. */ } throw error; }
            } finally { db.release(); }
          }
          const displayName = Array.from((claims.name ?? '').trim()).slice(0, 120).join('') || 'Google user';
          const email = claims.email && !optionalEmailSchema.validate(claims.email).error ? claims.email : null;
          const pendingToken = randomBytes(32).toString('base64url');
          await pool.execute('DELETE FROM google_pending_registrations WHERE expires_at < ?', [now]);
          await pool.execute('INSERT INTO google_pending_registrations (token_hash, subject, display_name, email, email_verified, expires_at) VALUES (?, ?, ?, ?, ?, ?)', [hash(pendingToken), Buffer.from(claims.sub), displayName, email, claims.email_verified ?? null, new Date(now.getTime() + 600000)]);
          return { pendingToken };
        }
        // Only an already linked Google identity can update its own authoritative Gmail; never merge accounts.
        await attachVerifiedGoogleGmail(pool, userId, claims.email ?? null, claims.email_verified ?? null);
        stage = 'session_issue';
        return await issueGoogleSession(pool, userId, claims.sub, new Date(), lifetimes);
      } catch (error) { diagnostic?.(stage, stage === 'token_exchange' ? classifyGoogleExchangeError(error) : undefined, stage === 'token_exchange' ? googleExchangeHttpStatus(error) : undefined, stage === 'token_exchange' ? googleExchangeEndpoint(error) : undefined); throw error; }
    },
    async complete(token, accepted) {
      if (!validToken(token) || accepted !== true) { diagnostic?.('complete_invalid_token'); return null; }
      const now = new Date();
      let stage: GoogleCompleteStage = 'complete_connection';
      try {
        const db = await pool.getConnection();
        try {
          stage = 'complete_begin';
          await db.beginTransaction();
          try {
            stage = 'complete_lookup';
            const [rows] = await db.execute<PendingRow[]>('SELECT subject, display_name, email, email_verified FROM google_pending_registrations WHERE token_hash = ? AND expires_at > ? FOR UPDATE', [hash(token), now]);
            const pending = rows[0];
            if (!pending) { await db.rollback(); diagnostic?.('complete_pending_missing'); return null; }
            const subject = pending.subject.toString(), userId = randomUUID();
            const existingGmail = verifiedGoogleGmail(pending.email, pending.email_verified);
            if (existingGmail) {
              stage = 'complete_link_existing';
              const linked = await linkVerifiedGoogleAccount(db, existingGmail, subject, now, lifetimes);
              if (linked.kind === 'blocked') { await db.rollback(); diagnostic?.('link_blocked'); return null; }
              if (linked.kind === 'linked') {
                stage = 'complete_pending_delete';
                await db.execute('DELETE FROM google_pending_registrations WHERE token_hash = ?', [hash(token)]);
                stage = 'complete_commit';
                await db.commit();
                diagnostic?.('complete_committed');
                return linked.session;
              }
            }
            stage = 'complete_user';
            await db.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, ?, 'active')", [userId, pending.display_name]);
            stage = 'complete_identity';
            await db.execute("INSERT INTO external_identities (id, user_id, provider, provider_subject, provider_email, provider_email_verified) VALUES (?, ?, 'google', ?, ?, ?)", [randomUUID(), userId, pending.subject, pending.email, pending.email_verified]);
            stage = 'complete_role';
            await db.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'user')", [userId]);
            const gmail = verifiedGoogleGmail(pending.email, pending.email_verified);
            stage = 'complete_contact';
            if (gmail) await db.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at, is_primary) VALUES (?, ?, 'email', ?, ?, ?, 1)", [randomUUID(), userId, gmail, Buffer.from(gmail), now]);
            stage = 'complete_pending_delete';
            await db.execute('DELETE FROM google_pending_registrations WHERE token_hash = ?', [hash(token)]);
            stage = 'complete_session';
            const session = await issueGoogleSessionInTransaction(db, userId, subject, now, lifetimes, step => { stage = step === 'identity_check' ? 'complete_session_identity_check' : step === 'session_insert' ? 'complete_session_insert' : 'complete_session_refresh_insert'; });
            stage = 'complete_commit';
            await db.commit();
            diagnostic?.('complete_committed');
            return session;
          } catch (error) { try { await db.rollback(); } catch { /* Preserve original failure. */ } throw error; }
        } finally { db.release(); }
      } catch (error) {
        const duplicate = error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY';
        diagnostic?.(stage, duplicate ? 'database_duplicate' : classifyRegistrationError(error));
        if (duplicate) return null;
        throw error;
      }
    }
  };
}
