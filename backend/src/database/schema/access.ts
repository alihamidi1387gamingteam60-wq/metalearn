import { sql } from 'drizzle-orm';
import { char, datetime, index, mysqlTable, primaryKey, text, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth.js';

const id = (name: string) => char(name, { length: 36 });
const created = () => datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`);

// One version per managed admin supports safe whole-form edits and stale-write detection.
export const adminAccess = mysqlTable('admin_access', {
  userId: id('user_id').primaryKey().references(() => users.id),
  version: id('version').notNull(), createdAt: created()
});
export const adminPermissionGrants = mysqlTable('admin_permission_grants', {
  userId: id('user_id').notNull().references(() => adminAccess.userId),
  permission: varchar('permission', { length: 80 }).notNull()
}, t => [primaryKey({ columns: [t.userId, t.permission] })]);
export const accessAudit = mysqlTable('access_audit', {
  id: id('id').primaryKey(), actorId: id('actor_id').notNull().references(() => users.id),
  targetId: id('target_id').notNull().references(() => users.id), action: varchar('action', { length: 40 }).notNull(),
  changes: text('changes').notNull(), reason: varchar('reason', { length: 500 }), createdAt: created()
}, t => [index('access_audit_created_idx').on(t.createdAt, t.id)]);
