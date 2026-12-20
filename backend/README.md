# MetaLearn backend — experimental, not ready for real accounts

Independent Express/TypeScript backend with Drizzle schema/migrations, MariaDB/mysql2, Argon2id, FarazSMS, Resend and Google OIDC. The corresponding Next.js forms call the API through a same-origin server-side proxy. **No migration has been applied to the owner's database, and no real provider, Google, MariaDB concurrency or browser end-to-end test has been performed.** Routes remain disabled by default. See [TESTING.md](TESTING.md) before any database operation.

## Current routes

- Always: `GET /api/v1/health` (liveness only), `GET /api/v1/auth/csrf`.
- Password flag: login, refresh, logout, logout-all and current-user. Login requires an active account and a verified identifier; opaque session tokens are stored as hashes. Concurrent refresh of the same token can trigger family revocation; clients must serialize refreshes.
- Registration flag: registration, phone resend and verify. Registration requires explicit acceptance of actual policy versions, uses a browser-bound scoped cookie and activates a pending user on phone verification; it does not automatically log in.
- Email flag: authenticated email code send/verify for an already attached unverified address. It does not add/change email.
- Recovery flag: generic request with chosen verified phone/email channel, code verification and a one-use password-reset grant; reset revokes existing sessions and recovery grants. It does not automatically log in.
- Google flag: fixed Google OIDC issuer, state, browser-bound one-use flow, nonce, PKCE and JWS validation via `openid-client`. Identity uses Google `sub`; equal emails are not merged, contacts are not auto-verified, and policy consent is not fabricated. Google-only accounts currently lack a complete contact onboarding/recovery flow.

All state-changing auth routes require an allowed `Origin` and CSRF token. Cookies are host-only, HttpOnly, SameSite=Lax and Secure with `__Host-` prefixes in production. Use a same-site deployment with correct proxy/origin configuration. The default Express client IP is the direct peer; behind the Next proxy, IP throttles may group users together until a reviewed trusted-proxy policy is configured.

## Outstanding safety and completion work

- Test every migration on an isolated real MariaDB, including locking, constraints, transaction races, owner bootstrap and provider failures. Draft migrations may partially apply on error.
- Registration/recovery provider and database timings can disclose account eligibility despite generic bodies. Expired pending registrations can strand a contact; safe recovery/cleanup is missing. Provider delivery retries and expired-record cleanup are also missing.
- Password-change security notification is **not implemented**. The no-phone fallback remains undecided. A breached-password blocklist and security review are needed.
- Email add/change and secure identity linking need recent authentication and are not implemented. Google-only users have no complete path to verify a contact. Google-verified email eligibility for recovery remains unresolved.
- End-to-end UI, Google signature/JWKS, delivery, browser cookies, navigation, localization/accessibility and production proxy behavior remain untested. The frontend implements the main route calls but cannot make disabled routes work. A form response is not proof of provider delivery.
- Review dependency advisories, least-privilege DB accounts, transport security, logging, throttling and secrets before any production use.

`npm run bootstrap:owner` is an interactive local CLI for an already active user with a verified contact and seeded roles. It has no hardcoded password, cannot create/verify users, and is not tested on MariaDB. Do not treat synthetic test contacts as verified real identities.

Configuration templates are `.env.example` (root, public frontend/proxy settings) and `backend/.env.example` (backend settings). Copy real values only to ignored local env files, never to Git or chat. Google callback must exactly match the registered URL and configured backend origin. See the test guide for explicit opt-in safeguards and locally scoped test database setup.
