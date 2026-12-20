# Test and local setup guide (experimental)

The frontend and backend are separate npm projects. Use a supported Node.js LTS (22 or newer for the backend). Nothing here should be run against real users or important data. Current endpoints are experimental and disabled by default. Security review, real MariaDB compatibility/concurrency tests, provider tests, browser tests and the outstanding items in the README are still required.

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
4. The route flags in the backend example default to `false`. Do not switch them on for real users until the unfinished security issues and integration tests are addressed. Starting the backend alone opens no connection until a feature uses the pool; the health endpoint is liveness, not readiness.
5. Only after implementation and database review, coordinate actual SMS/Resend/Google testing. Provider acceptance is not proof of delivery or ownership. The Google OAuth flow requires outbound access from the backend machine. Never send keys or passwords in chat.

## Optional live SMS provider smoke test

Confirm the account supports the IranPayamak pattern API, configure the SMS variables in the ignored backend `.env`, and obtain the recipient's consent before sending. Run `npm run sms:test-live` from `backend` in an interactive terminal and confirm the send when prompted. It sends one real SMS, may cost money, does not use the database, and generates a test code which cannot be used to sign in. Provider acceptance does not prove delivery. Do not share keys, phone numbers or the code in logs/chat. The FarazSMS panel compatibility and actual delivery must be verified separately; all automated SMS tests use mocks.

## Optional live Resend smoke test

Set `RESEND_API_KEY` and `EMAIL_FROM` in the ignored backend `.env` and optionally `EMAIL_REPLY_TO`. The Resend test sender `onboarding@resend.dev` can only send to the email address owning the Resend account; general recipients require a verified domain. In an interactive terminal from `backend`, run `npm run email:test-live` and confirm sending to an address you control. It sends one real verification-style email, but the generated test code is not stored and cannot authenticate a user. It does not touch the database. Acceptance is not proof of delivery; check inbox and spam, and do not share addresses, codes, or keys. Automated tests use mocked transport.

### Google first-time registration and terms

Apply the reviewed `0006` migration only after a database backup. Existing Google identities sign in normally; a new verified Google identity must explicitly check the acknowledgement before an account is created. No terms URL or version is required and no versioned consent record is fabricated; publish real terms and review consent requirements before real use. Pending Google registrations expire after ten minutes; expired rows are removed by a ten-minute cleanup while the Google-enabled backend is running and when new pending registrations are created. If the backend is stopped, cleanup resumes on startup. Google key endpoint access is still needed; this change does not fix HTTP 403 connectivity.

### New account and password validation

New registrations require a trimmed name longer than five Unicode code points (up to 120), a valid Iranian mobile number, and, if provided, a valid email. Newly created or reset passwords must contain 15–128 Unicode code points (maximum 512 UTF-8 bytes), at least one ASCII uppercase letter, one ASCII lowercase letter, and one ASCII digit. Existing password login is not subject to the new composition rule. The frontend now depends on `libphonenumber-js`; install frontend dependencies after pulling. Run the validation unit tests with `backend/node_modules/.bin/tsx --test test/auth-validation.test.ts` after installing backend dependencies.

### TEMPORARY — local fake SMS (remove before real use)

The optional `AUTH_LOCAL_FAKE_SMS=true` switch is a **deliberately insecure test shortcut**. It does not send SMS; phone registration and phone recovery accept `12345` for a bound, unexpired challenge. Password reset still requires an active account with a phone marked verified in the configured local database. It does not test phone ownership, FarazSMS, real OTP delivery, or production readiness; fake-verified accounts, contacts and owners must never be treated as genuinely verified or moved to a real database. Email OTP continues to use the real email path.

This mode fails closed unless `NODE_ENV=development`, DB_HOST is localhost/127.0.0.1, DB_NAME is set, and every configured CORS origin is local HTTP. It binds the backend to 127.0.0.1 and is disabled by default. Set `NEXT_PUBLIC_LOCAL_FAKE_SMS=true` in the frontend local development environment to display the five-digit input and warning; restart frontend and backend after configuration changes. This modifies the configured local database; back it up first. A separate disposable database is recommended, and the selected database must be migrated and seeded deliberately. Normal registration still requires explicit checkbox acceptance; it does not fabricate a versioned consent record. OTP and rate-limit secrets are still required. Recovery still requires configured email provider settings for the email route even when testing phone recovery.

**TODO remove this entire shortcut**, reset both flags to false/remove them, retire test data, verify the real FarazSMS integration and six-digit delivery end-to-end before deployment. Never enable on a network-exposed host or production, and do not treat fake-verified accounts as verified or copy them to production.

### Registration diagnostics (local only)

If registration fails, temporarily set `AUTH_REGISTRATION_DEBUG=true` in the ignored backend `.env` and restart the backend. Only fixed stage/field labels and allowlisted database error categories are logged; no form values, SQL, credentials, tokens or provider response bodies are logged. In development the registration form also shows the request stage and HTTP status. The diagnostic does not prove that any SMS was delivered, and duplicate contacts and rate-limited requests deliberately retain generic responses. Disable diagnostics after troubleshooting.
