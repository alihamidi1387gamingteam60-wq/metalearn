# Initial identity data model — proposed

No tables/migrations exist yet. Types, indexes, limits, collation, identifier encoding, UTC precision, MySQL version and exact deletion behavior require migration review against the actual server. Use stable random UUID or UUIDv7 only after checking MySQL/Drizzle support and indexing tradeoffs; never use contact as user ID. All IDs in the API are opaque strings.

| Table | Fields / invariants |
|---|---|
| `users` | id PK; display_name; account_status; onboarding state/timestamp nullable; created_at, updated_at. Status independent of contacts and roles. |
| `user_contacts` | id PK, user_id FK, type email/phone, display value, normalized value, nullable verified_at, primary flag, timestamps; unique `(type, normalized_value)` with deliberate binary/case normalization semantics. Prevent multiple primary contacts per user/type using a tested MySQL-compatible constraint or locking strategy; do not assume a partial index exists. Pending contact reservation expiration needs explicit design. |
| `external_identities` | id, user_id FK, provider, provider_subject case-sensitive, provider_email nullable, provider_email_verified claim nullable, timestamps; unique `(provider, provider_subject)`; no automatic link by email. |
| `password_credentials` | id, unique user_id FK, Argon2id hash, changed_at, timestamps; no confirmation password. Optional for social-only users. |
| `auth_sessions` | id, user_id FK, status, minimal device/user-agent metadata, optional privacy-reviewed IP metadata, last_seen_at, absolute expires_at, revoked_at, created_at; indexes by user/status and expiry. |
| `refresh_tokens` | id, session_id FK, unique digest, family_id, consumed_at, replaced_by_id nullable, revoked_at, expires_at, created_at; indexes by session/family and expiry. Atomic consume and replacement; never raw values. |
| `auth_challenges` | id, user_id/contact_id FK, channel, purpose, keyed code digest, expiry, attempt count/max, consumed_at, created_at; challenge subject/contact/purpose binding, unique/active policy and cleanup. |
| `user_consents` | id, user_id FK, consent_type, policy_version, accepted_at; unique user/type/version where appropriate. Store actual consent, never fabricate it. |
| `roles` | id or fixed identifier unique: `user`, `teacher`, `admin`, `owner`; idempotent reference seeder, no accounts or passwords. |
| `user_role_assignments` | user_id and role_id FK, created_at; unique pair; every account receives `user`, and `teacher`/`admin`/`owner` can be assigned independently as authorized. Teacher inherits user capabilities in the future policy; do not duplicate permission state in this table. |

Additional transient reset grant and OAuth state persistence are required: design dedicated time-limited one-use records or a reviewed safe alternative; they cannot be an unbound client flag. An explicit protected primary-owner singleton/constraint must prevent simultaneous bootstrap races; a role alone cannot guarantee one owner. Delivery outbox and pending registration lifecycle may require further tables; final schema depends on approved workflows, not the list above being artificially exhaustive.

Foreign keys and database unique constraints enforce identity and relationship integrity. Use transactions around registration, Google linking, challenge consumption, password reset and refresh rotation, with conditional updates/row locks. Verify collation for case-sensitive provider subjects and exact contact uniqueness; handle duplicate-key races generically. Prevent primary-contact deletion from removing the last usable authentication method using a transactional service rule. Avoid cascade deletion of security/consent records without an explicit retention/privacy policy. No raw OTP, access/refresh tokens, passwords or OAuth secrets in tables or logs.
