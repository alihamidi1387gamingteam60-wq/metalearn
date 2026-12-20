# MetaLearn backend — foundation, not a working authentication service

This separate Node.js/TypeScript project currently contains an Express **liveness** endpoint, a preliminary Drizzle schema and generated SQL, a role seeder, and a FarazSMS adapter. **No registration, login, OAuth, recovery, CSRF, rate limiting, session management or owner bootstrap is implemented. The existing frontend auth screens remain a mock and must not be used for real accounts.**

## Local setup

1. Install a supported Node.js LTS, run `npm ci` in this directory.
2. If `.env` does not already exist, copy `.env.example` to `.env` and fill values locally. Never commit `.env` or secrets. XAMPP must be on the same machine as this backend when `DB_HOST=localhost`.
3. `npm run dev` starts the API on the configured port. `GET /api/v1/health` is **liveness only**, not a database connection or security readiness check. Nothing authenticates yet.
4. `npm test`, `npm run typecheck`, `npm run build` and `npm run db:check` are offline checks.

## Database (do not run against real data without review)

`npm run db:generate` uses the TypeScript schema to generate versioned SQL and snapshots. `npm run db:check` checks migration metadata; it does **not** validate SQL against MariaDB. The initial generated SQL is **draft and untested on MariaDB 10.11**. Review the migration, database charset/collation, keys, CHECK enforcement, indexes, timezone, table ownership and missing auth workflow entities before applying. The schema requires further work for active-primary-contact uniqueness, pending registration expiration, reset grants, OAuth state and delivery outbox. Do not deploy as a completed auth schema.

`npm run db:migrate` uses `DB_MIGRATION_USER` and `DB_MIGRATION_PASSWORD`, not the runtime database account. It expects the named database to already exist. Database creation, privileges, backups, and execution require owner authorization. MariaDB DDL may implicitly commit; a migration failure is not guaranteed to roll back. `npm run db:seed` uses the runtime DB account to idempotently insert the four role identifiers; it creates no users and must only run after approved migrations. No migration, seeder or DB operation has been run on the owner's computer.

## SMS

The adapter uses the FarazSMS IranPayamak HTTPS API, not the older IPPanel endpoint. Confirm the real panel/API before configuring it. Provider acceptance is not proof of delivery or contact ownership. No route exposes SMS sending, and the authentication system does not call it yet.

## Security / dependency status

This is not production-ready. Production requires secured least-privilege database accounts, HTTPS and proxy configuration, CSRF and throttling, OAuth validation, session and recovery implementation, privacy/consent, abuse testing and a security review. At the time of adding Drizzle Kit, `npm audit` reported four moderate development-dependency vulnerabilities via its esbuild tooling; `npm audit --omit=dev` reported zero. Do not force-upgrade or downgrade without reviewing compatibility; recheck before deployment.
