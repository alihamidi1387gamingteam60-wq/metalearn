# MetaLearn backend — foundation, not a working authentication service

This separate Node.js/TypeScript project currently contains an Express **liveness** endpoint, a preliminary Drizzle schema and generated SQL, a role seeder, an owner bootstrap CLI, challenge-code helpers, and isolated FarazSMS/Resend adapters. **Liveness and CSRF routes are available. Experimental password-login, refresh, logout and current-user routes exist but are disabled by default and have not been tested on MariaDB. Experimental registration and phone-verification routes also exist but are disabled by default; Experimental Google OAuth and recovery routes are disabled by default. Frontend authentication screens remain a mock and must not be used for real accounts.**

## Local setup

1. Install a supported Node.js LTS, run `npm ci` in this directory.
2. If `.env` does not already exist, copy `.env.example` to `.env` and fill values locally. Never commit `.env` or secrets. XAMPP must be on the same machine as this backend when `DB_HOST=localhost`.
3. `npm run dev` starts the API on the configured port. `GET /api/v1/health` is **liveness only**, not a database connection or security readiness check. `GET /api/v1/auth/csrf` issues a browser CSRF token. Experimental password routes are disabled by default; do not enable them for real accounts or production before MariaDB and security review.
4. `npm test`, `npm run typecheck`, `npm run build` and `npm run db:check` are offline checks.

## Database (do not run against real data without review)

`npm run db:generate` uses the TypeScript schema to generate versioned SQL and snapshots. `npm run db:check` checks migration metadata; it does **not** validate SQL against MariaDB. The initial generated SQL is **draft and untested on MariaDB 10.11**. Review the migration, database charset/collation, keys, CHECK enforcement, indexes, timezone, table ownership and missing auth workflow entities before applying. The schema requires further work for active-primary-contact uniqueness, pending registration expiration, reset grants, OAuth state and delivery outbox. Do not deploy as a completed auth schema.

`npm run db:migrate` uses `DB_MIGRATION_USER` and `DB_MIGRATION_PASSWORD`, not the runtime database account. It expects the named database to already exist. Database creation, privileges, backups, and execution require owner authorization. MariaDB DDL may implicitly commit; a migration failure is not guaranteed to roll back. `npm run db:seed` uses the runtime DB account to idempotently insert the four role identifiers; it creates no users and must only run after approved migrations. No migration, seeder or DB operation has been run on the owner's computer.

## Owner bootstrap (not yet end-to-end verified)

`npm run bootstrap:owner` requires an interactive terminal and an **existing active user with a verified contact**. It does not create accounts, passwords or contact verification. It asks for the user's UUID and an explicit confirmation; a transaction inserts the protected singleton and assigns the owner role. The roles must already be seeded and the database/migration reviewed and applied. It refuses an existing primary owner. This CLI has not been tested with MariaDB and is not a public owner-promotion API. Local machine and DB privileges remain the security boundary; never use a test contact as a verified identity. No user exists yet because registration has not been implemented.

## Challenge and email helpers

Challenge codes are six-digit values generated via a secure random source and bound to challenge ID, contact ID and purpose with an HMAC. Set `OTP_HMAC_SECRET` to a unique base64-encoded random key of at least 32 bytes; never store the key in Git or logs. Helpers alone do not implement expiry, single-use, transaction-safe attempt limits or throttling: these must be enforced by the future authentication service. Resend has an isolated adapter for verification/recovery emails and password-change notices, but no route calls it; sending requires local configuration, a verified sender or restricted test account. No live delivery was tested.

## SMS

The adapter uses the FarazSMS IranPayamak HTTPS API, not the older IPPanel endpoint. Confirm the real panel/API before configuring it. Provider acceptance is not proof of delivery or contact ownership. No route exposes SMS sending; the internal registration service calls it but is not exposed through an API.

## Security / dependency status

This is not production-ready. Production requires secured least-privilege database accounts, HTTPS and proxy configuration, CSRF and throttling, OAuth validation, session and recovery implementation, privacy/consent, abuse testing and a security review. At the time of adding Drizzle Kit, `npm audit` reported four moderate development-dependency vulnerabilities via its esbuild tooling; `npm audit --omit=dev` reported zero. Do not force-upgrade or downgrade without reviewing compatibility; recheck before deployment.

## Password and challenge lifecycle building blocks

Password hashing uses Argon2id (19 MiB, two iterations, one lane), with 15–128 Unicode code points and a 512-byte ceiling. A breached-password blocklist and login timing/rate-limit strategy are still required before enabling login. The challenge lifecycle has a mysql2 transactional store using `SELECT ... FOR UPDATE`, plus a contact-verification service that consumes a challenge and updates its contact in the same transaction; phone verification can activate a pending user. These are not connected to any route and have been tested only with mocked connections, not MariaDB. Challenge issuance, authenticated or registration-scoped context and endpoint throttling are not implemented. Native Argon2 installation should be verified on the target system.

## Registration and CSRF implementation status

`registerAccount` validates input and explicit accepted policy versions, creates a pending account, contacts, Argon2id credential, base role, consents and phone challenge in one transaction, then calls the SMS adapter. This is an internal service only: there is **no registration route**, registration-scoped cookie, resend, rate limiting, collision response strategy or SMS failure recovery yet. Do not wire it directly to a public endpoint until those controls and a real published terms/privacy policy are in place. Database tests use mocks; the SQL has not run against MariaDB. SMS failure after commit leaves a pending account. No live SMS was sent.

The `/api/v1/auth/csrf` endpoint issues a random browser-bound double-submit token and all unsafe methods under `/api/v1/auth` require it alongside an explicitly allowed `Origin`. Cookies are host-only, HttpOnly, SameSite=Lax and Secure with the `__Host-` prefix in production. Deploy frontend and backend same-site; cross-site deployments need a separately reviewed cookie policy. This protection does not replace OAuth state, endpoint authorization, throttling, XSS defenses or TLS.

## Session and rate-limit building blocks (not integrated)

The mysql2 session module creates opaque random tokens, stores their hashes, rotates tokens within a database transaction and revokes a token family on reuse. It is wired to experimental password login, refresh and logout routes with HttpOnly cookies and transactional rechecking of the password proof; these routes are disabled by default and require real database and security testing. Concurrent refreshes of the same token are deliberately treated as reuse, so a client must serialize refresh requests. The code and SQL have only been tested with mock connections, not MariaDB or concurrent requests.

A shared MySQL/MariaDB fixed-window rate-limit store and draft migration have been added. It stores HMAC-derived keys rather than raw identifiers, and is used by experimental password login for IP and normalized-contact counters. Set a separate random 32-byte base64 `RATE_LIMIT_HMAC_SECRET` locally before enabling the experimental password routes. Route-specific limits, appropriate proxy/IP configuration, expiry cleanup and uniform public responses remain to be designed and tested. Neither migration has been applied.

## Experimental password endpoints

With `AUTH_PASSWORD_ENABLED=true`, valid database configuration and a unique canonical base64 `RATE_LIMIT_HMAC_SECRET` of at least 32 random bytes, the server exposes `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/logout-all` and `GET /api/v1/me`. The POST endpoints require the CSRF token and allowed Origin. Login accepts exactly `{identifier,password}` and requires a verified contact and active account. It returns a minimal user and an HttpOnly cookie; frontend forms do not use these routes. Invalid credentials have a generic response. Session and rate-limit SQL has only been tested with mocks; no MariaDB, parallel refresh, actual proxy, timing-enumeration or end-to-end tests were performed. Keep this disabled until those checks, remaining auth functionality and security review are complete. The default Express IP is the direct peer; deploying behind a trusted proxy requires explicit, reviewed trust-proxy configuration or IP throttling may affect all users together.

## Experimental registration endpoints

When explicitly enabled, `POST /api/v1/auth/register`, `/phone/send-code` and `/phone/verify-code` use a short-lived, scoped HttpOnly cookie, database-backed rate limits, and a transaction that binds phone verification to the pending account. Verification activates the account but does not issue a login session. Resend creates a replacement challenge. The registered phone is sent to FarazSMS if configured; no delivery has been tested. Configuration requires independently generated OTP and rate-limit keys, real published policy versions and an approved SMS provider. The frontend remains mock and is not wired.

**Do not use for real accounts or production:** database locking/concurrency, provider delivery, timing enumeration, expired pending-account recovery and browser flows are not validated. Duplicate and delivery failures use generic responses but different execution times can leak account state. An expired pending flow can leave a contact unavailable for re-registration; cleanup or secure recovery is required. No automatic login or email verification is provided. The registration migration is a draft and has not been applied.

## Experimental authenticated email verification

When password authentication and `AUTH_EMAIL_ENABLED` are explicitly enabled, authenticated users can call `POST /api/v1/auth/email/send-code` and `POST /api/v1/auth/email/verify-code`. The server chooses the pending email belonging to the session user; user IDs and email addresses are not accepted in the request body. The first route responds generically regardless of eligibility or provider acceptance; the second consumes a purpose-bound one-time challenge and verifies the contact. Both require CSRF, apply database-backed limits, and require locally configured Resend and independent OTP/rate-limit keys.

These routes are disabled by default and have only mock tests. They are not connected to the UI, do not support email change/linking, and do not resolve simultaneous revocation/contact-update races, deadlocks, delivery retries, production IP/proxy configuration or real MariaDB/Resend testing. Do not use with real accounts before review and integration testing.

## Experimental password recovery

With `AUTH_RECOVERY_ENABLED=true`, the backend exposes request, code verification and reset endpoints. The caller selects phone or email; both the identifier and chosen destination must already be verified on the same active account. A generic response and a short-lived browser cookie are returned even if no destination is eligible. A valid code creates a separate one-use reset grant. Successful reset atomically changes the hash and revokes outstanding recovery flows, grants and sessions. The caller is not signed in automatically. Both FarazSMS and Resend configuration are currently required to enable the feature.

**Do not enable for real accounts:** notification of a password change is not implemented, including the unresolved fallback when no phone exists. Provider timing may reveal whether a destination exists. The routes and SQL have only mock tests, not real MariaDB, delivery, race/concurrency or security testing; the frontend does not use them. The migration is unreviewed and not applied.

## Experimental Google sign-in

Google authorization-code sign-in can be enabled separately. It uses the maintained `openid-client` library, the fixed Google issuer, state, browser-bound one-use flow cookies, nonce, PKCE S256 and ID-token JWS signature validation. It identifies accounts exclusively by Google `sub`, never silently merges by email, does not invent policy consents, and does not mark a Google email as a verified MetaLearn contact. A new Google identity gets a base-user role and an active account without a fabricated phone. Existing sessions are issued via the same session store.

This is **disabled by default and not ready for real accounts**. It has mock-provider/database tests only; there has been no real Google discovery, token exchange, JWKS/signature, MariaDB, browser, account-linking, collision or concurrency test. No frontend button is wired. New Google-only accounts currently cannot add or verify a contact through a complete flow and therefore cannot use recovery/owner bootstrap. The OAuth migration is draft and unexecuted; expired flow cleanup and the Google-email eligibility policy remain. Never expose logs containing OAuth parameters, authorization codes or tokens. The verifier/nonce are transient sensitive data held in the database until consumed or cleaned up.

Startup requires `AUTH_GOOGLE_ENABLED=true`, `AUTH_PASSWORD_ENABLED=true`, local credentials and a separate rate key. `GOOGLE_CALLBACK_URL` must exactly equal the configured backend origin plus `/api/v1/auth/google/callback`; the frontend origin must be an allowed explicit origin. The provider discovery requires internet access from the machine running the backend. Configure these on the target computer, not in Git.
