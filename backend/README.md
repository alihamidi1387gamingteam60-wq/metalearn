# MetaLearn backend — foundation, not a working authentication service

This separate Node.js/TypeScript project currently contains an Express **liveness** endpoint, a preliminary Drizzle schema and generated SQL, a role seeder, an owner bootstrap CLI, challenge-code helpers, and isolated FarazSMS/Resend adapters. **Only the liveness and CSRF routes are exposed. Registration, rate-limit and session components exist internally but are not integrated; login, OAuth and recovery are not implemented. The existing frontend auth screens remain a mock and must not be used for real accounts.**

## Local setup

1. Install a supported Node.js LTS, run `npm ci` in this directory.
2. If `.env` does not already exist, copy `.env.example` to `.env` and fill values locally. Never commit `.env` or secrets. XAMPP must be on the same machine as this backend when `DB_HOST=localhost`.
3. `npm run dev` starts the API on the configured port. `GET /api/v1/health` is **liveness only**, not a database connection or security readiness check. `GET /api/v1/auth/csrf` issues a browser CSRF token. Nothing authenticates yet.
4. `npm test`, `npm run typecheck`, `npm run build` and `npm run db:check` are offline checks.

## Database (do not run against real data without review)

`npm run db:generate` uses the TypeScript schema to generate versioned SQL and snapshots. `npm run db:check` checks migration metadata; it does **not** validate SQL against MariaDB. The initial generated SQL is **draft and untested on MariaDB 10.11**. Review the migration, database charset/collation, keys, CHECK enforcement, indexes, timezone, table ownership and missing auth workflow entities before applying. The schema requires further work for active-primary-contact uniqueness, pending registration expiration, reset grants, OAuth state and delivery outbox. Do not deploy as a completed auth schema.

`npm run db:migrate` uses `DB_MIGRATION_USER` and `DB_MIGRATION_PASSWORD`, not the runtime database account. It expects the named database to already exist. Database creation, privileges, backups, and execution require owner authorization. MariaDB DDL may implicitly commit; a migration failure is not guaranteed to roll back. `npm run db:seed` uses the runtime DB account to idempotently insert the four role identifiers; it creates no users and must only run after approved migrations. No migration, seeder or DB operation has been run on the owner's computer.

## Owner bootstrap (not yet end-to-end verified)

`npm run bootstrap:owner` requires an interactive terminal and an **existing active user with a verified contact**. It does not create accounts, passwords or contact verification. It asks for the user's UUID and an explicit confirmation; a transaction inserts the protected singleton and assigns the owner role. The roles must already be seeded and the database/migration reviewed and applied. It refuses an existing primary owner. This CLI has not been tested with MariaDB and is not a public owner-promotion API. Local machine and DB privileges remain the security boundary; never use a test contact as a verified identity. No user exists yet because registration has not been implemented.

## Challenge and email helpers

Challenge codes are six-digit values generated via a secure random source and bound to challenge ID, contact ID and purpose with an HMAC. Set `OTP_HMAC_SECRET` to a unique base64-encoded random key of at least 32 bytes; never store the key in Git or logs. Helpers alone do not implement expiry, single-use, transaction-safe attempt limits or throttling: these must be enforced by the future authentication service. Resend has an isolated adapter for verification/recovery emails and password-change notices, but no route calls it; sending requires local configuration, a verified sender or restricted test account. No live delivery was tested.

## SMS

The adapter uses the FarazSMS IranPayamak HTTPS API, not the older IPPanel endpoint. Confirm the real panel/API before configuring it. Provider acceptance is not proof of delivery or contact ownership. No route exposes SMS sending, and the authentication system does not call it yet.

## Security / dependency status

This is not production-ready. Production requires secured least-privilege database accounts, HTTPS and proxy configuration, CSRF and throttling, OAuth validation, session and recovery implementation, privacy/consent, abuse testing and a security review. At the time of adding Drizzle Kit, `npm audit` reported four moderate development-dependency vulnerabilities via its esbuild tooling; `npm audit --omit=dev` reported zero. Do not force-upgrade or downgrade without reviewing compatibility; recheck before deployment.

## Password and challenge lifecycle building blocks

Password hashing uses Argon2id (19 MiB, two iterations, one lane), with 15–128 Unicode code points and a 512-byte ceiling. A breached-password blocklist and login timing/rate-limit strategy are still required before enabling login. The challenge lifecycle has a mysql2 transactional store using `SELECT ... FOR UPDATE`, plus a contact-verification service that consumes a challenge and updates its contact in the same transaction; phone verification can activate a pending user. These are not connected to any route and have been tested only with mocked connections, not MariaDB. Challenge issuance, authenticated or registration-scoped context and endpoint throttling are not implemented. Native Argon2 installation should be verified on the target system.

## Registration and CSRF implementation status

`registerAccount` validates input and explicit accepted policy versions, creates a pending account, contacts, Argon2id credential, base role, consents and phone challenge in one transaction, then calls the SMS adapter. This is an internal service only: there is **no registration route**, registration-scoped cookie, resend, rate limiting, collision response strategy or SMS failure recovery yet. Do not wire it directly to a public endpoint until those controls and a real published terms/privacy policy are in place. Database tests use mocks; the SQL has not run against MariaDB. SMS failure after commit leaves a pending account. No live SMS was sent.

The `/api/v1/auth/csrf` endpoint issues a random browser-bound double-submit token and all unsafe methods under `/api/v1/auth` require it alongside an explicitly allowed `Origin`. Cookies are host-only, HttpOnly, SameSite=Lax and Secure with the `__Host-` prefix in production. Deploy frontend and backend same-site; cross-site deployments need a separately reviewed cookie policy. This protection does not replace OAuth state, endpoint authorization, throttling, XSS defenses or TLS.

## Session and rate-limit building blocks (not integrated)

The mysql2 session module creates opaque random tokens, stores their hashes, rotates tokens within a database transaction and revokes a token family on reuse. It is not wired to HTTP cookies, login, refresh or logout; authentication proof and password-change races must be addressed during integration. Concurrent refreshes of the same token are deliberately treated as reuse, so a client must serialize refresh requests. The code and SQL have only been tested with mock connections, not MariaDB or concurrent requests.

A shared MySQL/MariaDB fixed-window rate-limit store and draft migration have been added. It stores HMAC-derived keys rather than raw identifiers, but no routes use it yet. Set a separate random 32-byte base64 `RATE_LIMIT_HMAC_SECRET` locally when integration is built. Route-specific limits, appropriate proxy/IP configuration, expiry cleanup and uniform public responses remain to be designed and tested. Neither migration has been applied.
