# Identity data model

The current schema in `backend/src/database/schema/auth.ts` has 18 tables. These implement the present account and authentication workflows, not future course or enrollment features. Database behavior and concurrency still require validation on a disposable MariaDB matching the deployment. IDs are opaque; contacts are not user IDs.

| Table(s) | Purpose |
|---|---|
| `users`, `user_contacts` | Account status and contact methods; contact uniqueness is enforced. The pending reservation and primary-contact lifecycle require further review. |
| `password_credentials`, `external_identities` | Optional password and separate provider identity; a verified Google Gmail may be linked transactionally to an active account with the exact independently verified Gmail contact. |
| `roles`, `user_role_assignments`, `platform_owner` | Additive roles and the primary-owner singleton. Owner bootstrap must be tested on MariaDB. |
| `auth_sessions`, `refresh_tokens` | Active sessions and hashed refresh-token rotation/reuse detection. |
| `auth_challenges`, `registration_flows` | Contact challenge and a restricted, one-use registration flow. |
| `recovery_flows`, `password_reset_grants` | Distinct stages for recovery and a short-lived one-use password reset grant. |
| `google_oauth_flows`, `google_pending_registrations` | One-use browser-bound OAuth state, then temporary verified provider identity awaiting terms acknowledgement. |
| `pending_contacts` | Expiring contact proposals scoped to an authenticated user. A contact is not inserted as usable until verification. |
| `auth_rate_limits` | Shared database-backed request counters. |
| `security_notifications` | Persistent outbox for password-change notifications, processed separately. |

The unused consent table is retired in migration 0007. The required terms checkbox is still checked, but no versioned acknowledgement is stored; privacy consent is not collected. Before real use, publish applicable policies and separately design any legally required records based on actual user action; do not fabricate consent.

Historic migrations are immutable because some databases have already applied them: the original migration creates the retired table and migration 0007 removes it. **The latter is destructive.** Stop all database writers, take a verified backup, inspect any data in the retired table, and review migrations 0006 and 0007 before running the standard migrator. It refuses to proceed if the retired table has records. Do not bypass this check with another migration runner. The check does not prevent concurrent writers; stop them first. MariaDB DDL may partially commit, so inspect failures before retrying. No migration has been applied by this change.

Retention/cleanup remains incomplete for multiple temporary flows, tokens, counters and challenges. Foreign keys, contact ownership invariants, constraints, indexes, timestamp updates from direct SQL, role grants and transaction concurrency need real-database verification. Do not delete records automatically without a reviewed retention policy, backup and dependency-aware deletion order. A verified flag on a pre-existing phone contact is not sufficient proof of ownership; existing contacts were not reverified by the provider switch.

Migration 0008 adds `pending_contacts`; it has not been applied by the agent. Stop writers, back up and review pending migrations before applying. Existing unverified contacts remain in place and use the legacy verification route; no historical data is silently promoted or deleted. Temporary proposed contacts expire and are removed by the backend cleanup. Expired, isolated pending phone registrations may be restarted without deleting accounts; unusual legacy records with additional contacts or links require review.

Migration 0009 adds a CHECK preventing owner assignments in user_role_assignments. Owner authority is derived solely from platform_owner; legacy owner assignments must be reviewed, not automatically deleted. The migration runner blocks if such assignments exist. Deploy in a controlled window with old writers stopped. Neither migration 0008 nor 0009 was applied by the agent. Database administrator privileges can bypass or alter these controls.
