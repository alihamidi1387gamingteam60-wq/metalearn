# System architecture — proposed

Existing Next.js root application and a separate `backend/` npm project form a lightweight monorepo. A modular Express monolith owns identity and future domains. Routes validate and dispatch; controllers map HTTP to explicit DTOs; services own workflows and transactions; repositories own Drizzle queries; provider adapters isolate Resend and **Faraz SMS**. No empty future modules, generic framework or DI container. MySQL is authoritative; only backend accesses it. Existing frontend components consume a small API client; no authentication secrets in client storage.

**Decisions and alternatives:**
- One deployable API, not microservices: simpler transactions, operations and local development; module boundaries allow later extraction. Scaling remains a future operational concern.
- Independent root and backend npm lockfiles, not workspaces: avoids moving or disturbing frontend; separate CI steps and explicit root TS/ESLint exclusion required.
- MySQL + Drizzle/mysql2: requested stack, typed schema, parameterized query builder and reviewed SQL migrations. Database unique constraints and transactions handle races, not application prechecks alone. Migration account is separated from runtime DML account. MySQL DDL can implicitly commit: review and plan recovery, do not assume migration rollback is transactional.
- Browser ideally calls same-origin `/api/v1` via a proxy to backend; simpler cookies/CORS, with extra proxy configuration and header/cookie forwarding. Alternative cross-origin credentialed API requires explicit topology, exact CORS allowlist and CSRF configuration. Do not make final cookie decisions until domains are known.
- App Router links preserve SPA transitions; OAuth is same-tab navigation to provider. Server enforces all permissions, never relies on React context.
- Operational logs carry request ID, action, result and carefully minimized data; redact secrets/contacts. Audit trail and analytics remain separate later.

Drizzle's [generate](https://orm.drizzle.team/docs/mysql/drizzle-kit-generate) emits SQL and snapshots; [migrate](https://orm.drizzle.team/docs/mysql/drizzle-kit-migrate) applies them. Commit and review both, use `check` where supported, and never reset a database or run destructive migration without explicit approval. Backend design and contracts are proposals, not deployed code.
