import { sql } from 'drizzle-orm';
import { boolean, char, check, datetime, index, int, mysqlEnum, mysqlTable, primaryKey, uniqueIndex, varbinary, varchar } from 'drizzle-orm/mysql-core';

const id = (name: string) => char(name, { length: 36 });
const created = () => datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`);
const updated = () => datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`).$onUpdate(() => new Date());

export const users = mysqlTable('users', {
  id: id('id').primaryKey(), displayName: varchar('display_name', { length: 120 }).notNull(),
  avatarId: int('avatar_id'), avatarPhotoKey: char('avatar_photo_key', { length: 36 }),
  accountStatus: mysqlEnum('account_status', ['pending', 'active', 'suspended', 'deleted']).notNull().default('pending'),
  onboardingCompletedAt: datetime('onboarding_completed_at', { fsp: 3 }), createdAt: created(), updatedAt: updated()
}, t => [index('users_display_name_id_idx').on(t.displayName, t.id), index('users_created_at_id_idx').on(t.createdAt, t.id)]);
export const userContacts = mysqlTable('user_contacts', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id),
  type: mysqlEnum('type', ['email', 'phone']).notNull(), value: varchar('value', { length: 254 }).notNull(),
  normalizedValue: varbinary('normalized_value', { length: 254 }).notNull(), verifiedAt: datetime('verified_at', { fsp: 3 }),
  isPrimary: boolean('is_primary').notNull().default(false), createdAt: created(), updatedAt: updated()
}, t => [uniqueIndex('contacts_type_value_unique').on(t.type, t.normalizedValue), index('contacts_user_idx').on(t.userId)]);
export const externalIdentities = mysqlTable('external_identities', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id),
  provider: varchar('provider', { length: 32 }).notNull(), providerSubject: varbinary('provider_subject', { length: 255 }).notNull(),
  providerEmail: varchar('provider_email', { length: 254 }), providerEmailVerified: boolean('provider_email_verified'),
  createdAt: created(), updatedAt: updated()
}, t => [uniqueIndex('external_provider_subject_unique').on(t.provider, t.providerSubject), index('external_user_idx').on(t.userId)]);
export const passwordCredentials = mysqlTable('password_credentials', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id), passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  passwordChangedAt: datetime('password_changed_at', { fsp: 3 }).notNull(), createdAt: created(), updatedAt: updated()
}, t => [uniqueIndex('password_user_unique').on(t.userId)]);
export const roles = mysqlTable('roles', { id: varchar('id', { length: 32 }).primaryKey() });
export const userRoleAssignments = mysqlTable('user_role_assignments', {
  userId: id('user_id').notNull().references(() => users.id), roleId: varchar('role_id', { length: 32 }).notNull().references(() => roles.id), createdAt: created()
}, t => [primaryKey({ columns: [t.userId, t.roleId] }), check('assignments_no_owner_check', sql`${t.roleId} <> 'owner'`)]);
export const platformOwner = mysqlTable('platform_owner', {
  singleton: int('singleton').notNull().primaryKey().default(1), userId: id('user_id').notNull().references(() => users.id), createdAt: created()
}, t => [check('owner_singleton_check', sql`${t.singleton} = 1`), uniqueIndex('owner_user_unique').on(t.userId)]);
export const authSessions = mysqlTable('auth_sessions', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id), status: mysqlEnum('status', ['active', 'revoked']).notNull().default('active'),
  userAgent: varchar('user_agent', { length: 255 }), lastSeenAt: datetime('last_seen_at', { fsp: 3 }).notNull(), expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  revokedAt: datetime('revoked_at', { fsp: 3 }), createdAt: created()
}, t => [index('sessions_user_status_idx').on(t.userId, t.status), index('sessions_expiry_idx').on(t.expiresAt)]);
export const refreshTokens = mysqlTable('refresh_tokens', {
  id: id('id').primaryKey(), sessionId: id('session_id').notNull().references(() => authSessions.id), familyId: id('family_id').notNull(),
  tokenHash: varbinary('token_hash', { length: 64 }).notNull(), consumedAt: datetime('consumed_at', { fsp: 3 }), replacedById: id('replaced_by_id'),
  revokedAt: datetime('revoked_at', { fsp: 3 }), expiresAt: datetime('expires_at', { fsp: 3 }).notNull(), createdAt: created()
}, t => [uniqueIndex('refresh_hash_unique').on(t.tokenHash), index('refresh_family_idx').on(t.familyId), index('refresh_session_idx').on(t.sessionId)]);
export const authChallenges = mysqlTable('auth_challenges', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id), contactId: id('contact_id').notNull().references(() => userContacts.id),
  purpose: mysqlEnum('purpose', ['phone_verification', 'email_verification', 'password_recovery']).notNull(),
  codeDigest: varbinary('code_digest', { length: 64 }).notNull(), expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  attemptsCount: int('attempts_count').notNull().default(0), maxAttempts: int('max_attempts').notNull(), consumedAt: datetime('consumed_at', { fsp: 3 }), createdAt: created()
}, t => [index('challenge_contact_purpose_idx').on(t.contactId, t.purpose), index('challenge_expiry_idx').on(t.expiresAt)]);
// A shared, persistent fixed-window counter; keys are keyed digests, not raw identifiers.
export const authRateLimits = mysqlTable('auth_rate_limits', {
  keyHash: varbinary('key_hash', { length: 32 }).notNull().primaryKey(),
  attempts: int('attempts').notNull(),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull()
}, t => [index('auth_rate_limits_expiry_idx').on(t.expiresAt)]);

export const registrationFlows = mysqlTable('registration_flows', {
  tokenHash: varbinary('token_hash', { length: 32 }).notNull().primaryKey(),
  userId: id('user_id').notNull().references(() => users.id),
  contactId: id('contact_id').notNull().references(() => userContacts.id),
  challengeId: id('challenge_id').notNull().references(() => authChallenges.id),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  consumedAt: datetime('consumed_at', { fsp: 3 }),
  createdAt: created()
}, t => [index('registration_flows_expiry_idx').on(t.expiresAt)]);

export const recoveryFlows = mysqlTable('recovery_flows', {
  tokenHash: varbinary('token_hash', { length: 32 }).notNull().primaryKey(),
  userId: id('user_id').notNull().references(() => users.id),
  contactId: id('contact_id').notNull().references(() => userContacts.id),
  challengeId: id('challenge_id').notNull().references(() => authChallenges.id),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  consumedAt: datetime('consumed_at', { fsp: 3 }), createdAt: created()
}, t => [index('recovery_flows_expiry_idx').on(t.expiresAt)]);
export const passwordResetGrants = mysqlTable('password_reset_grants', {
  tokenHash: varbinary('token_hash', { length: 32 }).notNull().primaryKey(),
  userId: id('user_id').notNull().references(() => users.id),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  consumedAt: datetime('consumed_at', { fsp: 3 }), createdAt: created()
}, t => [index('password_reset_grants_expiry_idx').on(t.expiresAt)]);

export const googleOauthFlows = mysqlTable('google_oauth_flows', {
  tokenHash: varbinary('token_hash', { length: 32 }).notNull().primaryKey(),
  stateHash: varbinary('state_hash', { length: 32 }).notNull(),
  nonce: varchar('nonce', { length: 128 }).notNull(),
  codeVerifier: varchar('code_verifier', { length: 128 }).notNull(),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  consumedAt: datetime('consumed_at', { fsp: 3 }), createdAt: created()
}, t => [index('google_oauth_flows_expiry_idx').on(t.expiresAt)]);

export const securityNotifications = mysqlTable('security_notifications', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id),
  event: mysqlEnum('event', ['password_changed']).notNull(),
  status: mysqlEnum('status', ['pending', 'processing', 'accepted', 'needs_review', 'failed']).notNull().default('pending'),
  attempts: int('attempts').notNull().default(0), availableAt: datetime('available_at', { fsp: 3 }).notNull(),
  leaseToken: id('lease_token'), leaseUntil: datetime('lease_until', { fsp: 3 }),
  createdAt: created(), updatedAt: updated()
}, t => [index('security_notifications_poll_idx').on(t.status, t.availableAt), index('security_notifications_user_idx').on(t.userId)]);

export const googlePendingRegistrations = mysqlTable('google_pending_registrations', {
  tokenHash: varbinary('token_hash', { length: 32 }).notNull().primaryKey(),
  subject: varbinary('subject', { length: 255 }).notNull(),
  displayName: varchar('display_name', { length: 120 }).notNull(),
  email: varchar('email', { length: 254 }),
  emailVerified: boolean('email_verified'),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(),
  createdAt: created()
}, t => [index('google_pending_expiry_idx').on(t.expiresAt)]);

// A proposed contact is not a login/recovery contact until successfully verified.
export const pendingContacts = mysqlTable('pending_contacts', {
  id: id('id').primaryKey(), userId: id('user_id').notNull().references(() => users.id),
  type: mysqlEnum('type', ['email', 'phone']).notNull(), value: varchar('value', { length: 254 }).notNull(),
  normalizedValue: varbinary('normalized_value', { length: 254 }).notNull(),
  codeDigest: varbinary('code_digest', { length: 64 }).notNull(),
  expiresAt: datetime('expires_at', { fsp: 3 }).notNull(), attemptsCount: int('attempts_count').notNull().default(0),
  createdAt: created()
}, t => [uniqueIndex('pending_contacts_user_type_unique').on(t.userId, t.type), index('pending_contacts_expiry_idx').on(t.expiresAt)]);
