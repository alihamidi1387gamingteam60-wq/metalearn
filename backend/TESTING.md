# Test and local setup guide (experimental)

The frontend and backend are separate npm projects. Use the root project Node version: 22.22.2+ on 22.x, 24.15.0+ on 24.x, or 26.x and newer. Nothing here should be run against real users or important data. Current endpoints are experimental and enabled without feature flags. Security review, real MariaDB compatibility/concurrency tests, provider tests, browser tests and the outstanding items in the README are still required.

## Offline tests (no database or real providers)

From the repository root:

```sh
npm ci
npm run test:auth
npm run typecheck
npm run lint
npm run build
npm ci --prefix backend
npm test --prefix backend
npm run db:check --prefix backend
```

The backend Node test runner uses mocked database connections and mocked SMS/email/OIDC providers. Passing these tests or `db:check` does **not** prove that MariaDB SQL, delivery, or Google sign-in works. The frontend tests cover the HTTP client, not a real browser or complete forms.

## Optional MariaDB integration test (requires explicit owner authorization)

`npm run test:integration --prefix backend` is skipped unless explicitly opted in. The test **applies all draft migrations**, creates synthetic non-owner records, and leaves tables and data behind. MariaDB DDL can implicitly commit and a failure can leave a partial schema. It never creates or drops a database, but is still a write operation. **Never run it on the application database or a database containing real data.**

After agreeing to the test, create a completely empty, disposable database whose name matches `metalearn_test_<suffix>` (lowercase letters, digits and underscores only) and a dedicated non-root account restricted to that database. Provide the following environment variables in your terminal, not in chat or Git:

- `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_NAME`, `TEST_DB_USER`, `TEST_DB_PASSWORD`
- `ALLOW_DISPOSABLE_DB_MIGRATION=yes`

Run `npm run test:integration --prefix backend`. It refuses root accounts, non-test names, non-MariaDB servers and any database with existing tables. It migrates the empty database and tests concurrent rate limits and one-use challenge consumption. It deliberately does **not** clean up/drop the database. The owner decides whether to remove that disposable database afterward. Other concurrency paths and the owner bootstrap still require real DB tests.

## Later local application testing

1. Review the migration SQL, back up anything important and coordinate separately before creating or migrating the application database. Never use the disposable integration database as the application database. The `db:migrate` command creates the configured database if absent (the migration account needs permission) and uses the Drizzle ORM migrator and migration account from `backend/.env`; `db:seed` uses the runtime account. Local development permits an explicitly empty migration password; production does not. Do not execute either without authorization.
2. Copy `backend/.env.example` to `backend/.env` and populate it only on the target computer. Runtime credentials, migration credentials, OAuth client secret, provider keys and independently generated HMAC keys must remain private and out of Git. Confirm that the FarazSMS account supports the documented IranPayamak pattern API. Google callback, allowed origins, sending domains and provider templates must match the local configuration.
3. Root `.env.example` documents the server-side proxy. Registration requires a checked acknowledgement but does not require a configured terms URL or version and does not persist a versioned consent record. Review published terms and applicable privacy and consent requirements before real use; no privacy consent is recorded. The frontend variables are public build configuration, never secrets.
4. Auth routes are always enabled; do not use real accounts until the unfinished security issues and integration tests are addressed. Startup runs a Google pending-registration cleanup against the database; the health endpoint is liveness, not readiness.
5. Only after implementation and database review, coordinate actual SMS/Resend/Google testing. Provider acceptance is not proof of delivery or ownership. The Google OAuth flow requires outbound access from the backend machine. Never send keys or passwords in chat.

## Optional live SMS provider smoke test

Confirm the account supports the IranPayamak pattern API, configure the SMS variables in the ignored backend `.env`, and obtain the recipient's consent before sending. Run `npm run sms:test-live` from `backend` in an interactive terminal and confirm the send when prompted. It sends one real SMS, may cost money, does not use the database, and generates a test code which cannot be used to sign in. Provider acceptance does not prove delivery. Do not share keys, phone numbers or the code in logs/chat. The FarazSMS panel compatibility and actual delivery must be verified separately; all automated SMS tests use mocks.

## Optional live Resend smoke test

Set `RESEND_API_KEY` and `EMAIL_FROM` in the ignored backend `.env` and optionally `EMAIL_REPLY_TO`. The Resend test sender `onboarding@resend.dev` can only send to the email address owning the Resend account; general recipients require a verified domain. In an interactive terminal from `backend`, run `npm run email:test-live` and confirm sending to an address you control. It sends one real verification-style email, but the generated test code is not stored and cannot authenticate a user. It does not touch the database. Acceptance is not proof of delivery; check inbox and spam, and do not share addresses, codes, or keys. Automated tests use mocked transport.

### Google first-time registration and terms

Apply the reviewed `0006` migration only after a database backup. Existing Google identities sign in normally. An unlinked Google identity with a Google-verified Gmail can sign in to an active account with the exact independently verified Gmail, after transactionally linking the identity. Unverified and non-Gmail claims cannot authorize linking. A genuinely new identity must explicitly check the acknowledgement before an account is created. No terms URL or version is required and no versioned consent record is fabricated; publish real terms and review consent requirements before real use. Pending Google registrations expire after ten minutes; expired rows are removed by a ten-minute cleanup while the backend is running and when new pending registrations are created. If the backend is stopped, cleanup resumes on startup. Google key endpoint access is still needed; this change does not fix HTTP 403 connectivity.

### New account and password validation

New registrations require a trimmed name longer than five Unicode code points (up to 120), a valid Iranian mobile number, and, if provided, a valid email. Newly created or reset passwords must contain 15–128 Unicode code points (maximum 512 UTF-8 bytes), at least one ASCII uppercase letter, one ASCII lowercase letter, and one ASCII digit. Existing password login is not subject to the new composition rule. The frontend now depends on `libphonenumber-js`; install frontend dependencies after pulling. Run the validation unit tests with `backend/node_modules/.bin/tsx --test test/auth-validation.test.ts` after installing backend dependencies.

### Phone verification

Configure FarazSMS locally and use a consenting recipient to check registration, resend, recovery and contact addition. Automated tests use injected transports and do not prove actual delivery or MariaDB correctness. Challenge digest version 2 invalidates outstanding older email and phone codes; stop old application instances and request new codes. Existing verified contacts and sessions are unchanged, and prior phone verification does not establish ownership.

### Authentication diagnostics (development only)

In development, registration, recovery and Google emit safe diagnostic labels automatically; no debug switches are needed. They do not include submitted values, SQL, credentials, tokens or provider response bodies. In development the forms also show request stage and HTTP status. A generic accepted recovery request does not establish whether an account or contact exists. Diagnostics do not prove SMS delivery.

All auth routes are enabled without feature flags. Startup requires database settings, independent rate-limit, OTP and JWT HMAC keys, FarazSMS and Resend configuration, Google credentials and valid frontend/backend/callback URLs. Google discovery occurs when Google login is requested, so a discovery network failure does not block other routes. Configuration and working delivery are still required for each provider.


### JWT access and refresh rotation

`JWT_ACCESS_SECRET` in the ignored backend `.env` must be an independent canonical base64 encoding of at least 32 cryptographically random bytes; do not reuse the OTP or rate-limit keys and never commit or share it. For local setup, generate a value with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`, place it only in the local `.env`, then restart the backend. Retain it across restarts, otherwise access tokens become invalid. Install backend dependencies after pulling. No new database migration is required for this change.

Access JWTs use an explicit HS256 algorithm, issuer, audience, type, subject, session ID and a maximum 10-minute lifetime. The API also checks the active account and session in the database for immediate revocation. The separate opaque refresh cookie is rotated transactionally; reuse revokes its family. Its maximum lifetime is 30 days and its inactivity limit is seven days. Browser auto-renewal serializes across tabs using Web Locks; browsers lacking Web Locks must sign in again when access expires. If a refresh response is lost, replay protection can require signing in again. Previous opaque session cookies can be rotated through the refresh endpoint, subject to the idle and absolute expiry limits.

These changes have automated tests with mocked databases and HTTP requests, but require browser/proxy and disposable MariaDB tests, including concurrent refresh, revocation, expired tokens, registration and Google flows. Never run integration migrations against real data.

### Migration 0007: retire the unused consent table

Stop application/worker writers, take and verify a database backup, and review both pending migrations (including 0006 if it has not yet been applied). The standard `npm run db:migrate` checks the old `user_consents` table and refuses to migrate if it contains any rows; inspect and decide how to preserve those records rather than bypassing the check. Migration 0007 drops the table and is destructive. A fresh install also creates it in the immutable original migration and drops it in 0007. Do not run migrations while writers are active or through an alternate runner that skips the check. MariaDB DDL may partially commit. No migration was applied by the code change itself.

### Token lifetimes

`ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_SESSION_TTL_SECONDS`, and `REFRESH_IDLE_TTL_SECONDS` are backend-only integer seconds. Defaults are 600, 2592000 and 604800 respectively. See `backend/README.md` for ranges, restart behavior and existing-session effects. The frontend schedules renewal based on the server-provided access duration. Unit tests use mocked sessions; a real MariaDB and browser test with shortened lifetimes is still required.

### Troubleshooting email verification

In development the backend logs fixed `Email verification diagnostic` labels only. `send_limited` means the account or IP sending limit was reached (the per-user window allows three requests in 15 minutes); `send_no_unverified_contact` means there is no eligible unverified email on the authenticated account; `send_provider_error` means the provider call failed or was rejected; `send_provider_accepted` means Resend accepted the request, not that the email was delivered. `add_` labels describe the corresponding email-add attempt. The generic HTTP response remains unchanged; diagnostics contain no email addresses, codes, user IDs, API keys or provider response text and are disabled in production. A standalone email smoke test sends a real message, independently of this flow, only after explicit interactive confirmation. The current UI allows opening the code entry after an acknowledged request without issuing a second send. Verify actual delivery and browser behavior separately; unit tests use mocks.

The existing interactive `npm run email:test-live` command reports Resend's error name, HTTP status and message with configured keys, address and code redacted. A limited network error code is also reported when the SDK encounters a fetch failure. Provider messages may still contain sensitive information: inspect output before sharing. The test makes a real send only after confirmation; production API responses stay generic. Backend development diagnostics can include similarly redacted messages and are disabled in production.

### Google completion diagnostics

In development, Google completion logs fixed `Google login diagnostic` labels only. `complete_invalid_token` means the pending cookie is missing or malformed; `complete_pending_missing` means its database row was not found or has expired. Other `complete_` labels identify the failing transaction step; a fixed category such as `database_duplicate`, `database_reference_missing`, or `database_schema_mismatch` is not a SQL message and does not disclose which account owns a contact. `complete_committed` means the transaction committed, not that the browser obtained cookies. `complete_cookie_issue` means cookie/session issuance failed after commit; `complete_commit` failure may have an uncertain commit result. In either case check sign-in before retrying, without deleting or merging accounts. Diagnostics are disabled in production. Never copy provider responses, request URLs, tokens, cookies, email addresses, SQL parameters, or raw database errors into logs or support messages. Browser messages show only an allowlisted HTTP stage and status in development. CSRF or network failures may occur before any Google diagnostic is logged.

### Existing-account Google linking

The automatic link does not merge accounts or move contacts. The account, verified contact, identity, and session are rechecked or written in a single transaction. If the local contact is unverified, the account is non-active, or an incompatible Google identity is already linked, no link or session is created. Identical normalized Gmail is required; aliases are not inferred. This changes the earlier no-automatic-link design by explicit user request. It makes control of Google an additional sign-in method for the existing account, including privileged roles. Automated tests use mocked SQL/provider flows; the opt-in disposable MariaDB concurrency test is not evidence of a test on the user database.

### Podcast creation and uploaded media

Install backend dependencies after pulling (`npm ci --prefix backend` from the repository root), then rebuild/restart both backend and Next. The user reported migration 0016 was already applied; no migration is run by this change. Creation and publication queries have not been tested by the assistant against a real MariaDB. An additional opt-in test is included in the disposable-database suite; never point that suite at an existing database.

The upload endpoint requires an active Owner session or an admin with `podcasts:update`, CSRF and an exact confirmation. The Owner's submission becomes public; admin submissions are private and pending, but review/approval and editing are not implemented yet. Audio and WebP covers live in `backend/uploads/podcasts/`, outside the public webroot; keep this directory on persistent private storage and back it up together with the database. Public reads resolve only through `podcast_publications`. Upstream reverse proxies must permit a multipart request of at least 110 MiB plus overhead, support streaming, and enforce suitable request limits and timeouts. The Next streaming route has been locally exercised with synthetic 12 MiB and 103 MiB bodies, not in the user's deployment.

Database commit uncertainty can leave unreferenced files; abrupt process termination can leave private staging files. There is no automated reconciliation yet. Never bulk-delete uploads; check references and backups first. Podcast foreign keys may prevent permanent deletion of an author, reviewer or publisher until a safe policy is implemented. Audio validation parses metadata and checks container/codecs but is not full decoding or malware scanning.

Owner podcast deletion is covered by mocked tests and an opt-in disposable MariaDB test; it has not been verified against the user database. Before testing, back up the database and podcast media. Deletion removes inbound references. Files shared by other revisions are retained; `uploads/podcasts/deletion-journal` holds recovery information for uncertain commits or incomplete cleanup and currently requires manual reconciliation against the database. No automatic journal cleanup is implemented.
