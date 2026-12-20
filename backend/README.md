# MetaLearn backend — experimental, not ready for real accounts

**Warning:** Phone registration and recovery temporarily use the fixed code `12345` and do not send SMS in any environment. Phone ownership is not verified. Phone registration and phone recovery request/verification rate limits are bypassed, and existing phone challenges accept the fixed code even if their code, attempt count or expiry differs. Valid unconsumed registration/recovery flows and eligible accounts are still required; email codes use their normal checks. Restore random OTPs, limits and FarazSMS before deploying.

Independent Express/TypeScript backend with Drizzle schema/migrations, MariaDB/mysql2, Argon2id, FarazSMS, Resend and Google OIDC. The corresponding Next.js forms call the API through a same-origin server-side proxy. **No migration has been applied to the owner's database, and no real provider, Google, MariaDB concurrency or browser end-to-end test has been performed.** Authentication routes are enabled without feature flags; all required provider settings and secrets must be configured. See [TESTING.md](TESTING.md) before any database operation.

## Current routes

- Always: `GET /api/v1/health` (liveness only), `GET /api/v1/auth/csrf`.
- Password: login, refresh, logout, logout-all and current-user. Login requires an active account and a verified identifier. Access is a signed JWT (10-minute default) in a separate HttpOnly cookie; refresh is an opaque cookie stored only as a hash, rotated once on use. Reuse revokes its family and server-side session. Sessions default to a 30-day absolute and 7-day refresh-inactivity limit; all three durations are configurable in seconds. The frontend uses Web Locks for multi-tab coordination; browsers without Web Locks fail closed for automatic refresh. A lost rotation response may require signing in again.
- Registration: registration, phone resend and verify. Registration requires explicit checkbox acceptance but does not record a policy version; it uses a browser-bound scoped cookie and activates a pending user on phone verification and issues a new authenticated session.
- Email: authenticated email code send/verify for an already attached unverified address. It does not add/change email.
- Recovery: generic request with chosen verified phone/email channel, code verification and a one-use password-reset grant; reset revokes existing sessions and recovery grants. It does not automatically log in.
- Google: fixed Google OIDC issuer, state, browser-bound one-use flow, nonce, PKCE and JWS validation via `openid-client`. Identity uses Google `sub`; equal emails are not merged, contacts are not auto-verified, and policy consent is not fabricated. Google-only accounts currently lack a complete contact onboarding/recovery flow.

All state-changing auth routes require an allowed `Origin` and CSRF token. Cookies are host-only, HttpOnly, SameSite=Lax and Secure with `__Host-` prefixes in production. Use a same-site deployment with correct proxy/origin configuration. The default Express client IP is the direct peer; behind the Next proxy, IP throttles may group users together until a reviewed trusted-proxy policy is configured.

## Outstanding safety and completion work

- Test every migration on an isolated real MariaDB, including locking, constraints, transaction races, owner bootstrap and provider failures. Draft migrations may partially apply on error.
- Registration/recovery provider and database timings can disclose account eligibility despite generic bodies. Expired pending registrations can strand a contact; safe recovery/cleanup is missing. Provider delivery retries and expired-record cleanup are also missing.
- Password-change security notifications have an experimental SMS worker; the no-phone fallback remains undecided. A breached-password blocklist and security review are needed.
- Email changes and secure identity linking are not implemented; initial email addition is experimental. Google-verified email eligibility for recovery remains unresolved.
- End-to-end UI, Google signature/JWKS, delivery, browser cookies, navigation, localization/accessibility and production proxy behavior remain untested. The frontend implements the main route calls but cannot make unavailable providers work. A form response is not proof of provider delivery.
- Publish applicable terms and review consent and privacy requirements before real use; checkbox acknowledgement is not retained as a versioned consent record; no privacy consent is collected or recorded. Review dependency advisories, least-privilege DB accounts, transport security, logging, throttling and secrets before any production use.

`npm run bootstrap:owner` is an interactive local CLI for an already active user with a verified contact and seeded roles. It has no hardcoded password, cannot create/verify users, and is not tested on MariaDB. Do not treat synthetic test contacts as verified real identities.

Configuration templates are `.env.example` (root, public frontend/proxy settings) and `backend/.env.example` (backend settings). Copy real values only to ignored local env files, never to Git or chat. Google callback must exactly match the registered URL and configured backend origin. See the test guide for explicit opt-in safeguards and locally scoped test database setup.

### Password-change security notices (experimental)

A successful password reset adds an outbox event in the same transaction. To run the batch worker (which can send real SMS), configure `SMS_SECURITY_PATTERN_CODE` and `SMS_SECURITY_ATTRIBUTES` using a separately approved FarazSMS pattern; then schedule `npm run notifications:work` periodically in the backend environment. It handles at most 20 events per invocation. No verified phone places an event in `needs_review`; no email fallback is implied. Failures retry up to five provider attempts, while `accepted` means provider acceptance, not delivery. Leases permit recovery after crashes, so duplicate notices are possible; inspect `failed` and `needs_review` events operationally without exposing contact data. Never put secrets in logs. Worker, concurrency, SQL and provider integration require testing against a disposable MariaDB and the actual approved SMS panel before use. Migration 0005 has not been applied by this project.

Adding an initial email requires a session created within the preceding ten minutes and independent email verification. Refreshing the session token does not extend that window. This is not a general email-change or identity-linking feature.
A recently created Google session does not prove that Google prompted for credentials again; do not treat this window as strong step-up authentication. Review this policy and test concurrent contact changes before production.

### Token lifetime settings

Set `ACCESS_TOKEN_TTL_SECONDS=600`, `REFRESH_SESSION_TTL_SECONDS=2592000` and `REFRESH_IDLE_TTL_SECONDS=604800` in the ignored backend `.env` to retain the existing defaults. Each is a positive whole number in seconds, with no unit suffix. Access is limited to 86400 seconds; session and idle to 31536000 seconds; access and idle cannot exceed the absolute session limit. If omitted the same defaults apply; empty or invalid settings fail startup. Restart the backend after changing them. No migration is needed.

Access expiry never exceeds its session expiry. Absolute expiry is stored when a session is issued; changing the setting affects new sessions, not already stored expiry dates. Refresh rotation preserves the absolute expiry. The idle limit is checked on refresh against the most recent rotation, including background browser refreshes, so it is not a measure of human activity. Changing the idle limit affects the next refresh of existing sessions. An already issued access token is not retroactively extended; reducing the configured access limit can cause an existing access token to be rejected earlier on verification. Flow-specific OAuth, registration, recovery, challenge and CSRF timeouts are separate and unchanged.
