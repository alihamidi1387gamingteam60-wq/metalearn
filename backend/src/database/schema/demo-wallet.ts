import { sql } from 'drizzle-orm';
import { bigint, char, check, datetime, index, int, mysqlTable, uniqueIndex } from 'drizzle-orm/mysql-core';
import { users } from './auth.js';

// Sandbox only. These are not payment records and must never fund real orders.
export const demoWalletEntries = mysqlTable('demo_wallet_entries', {
  id: bigint('id', { mode: 'bigint', unsigned: true }).primaryKey().autoincrement(),
  userId: char('user_id', { length: 36 }).notNull().references(() => users.id),
  requestId: char('request_id', { length: 36 }).notNull(),
  amountToman: int('amount_toman', { unsigned: true }).notNull(),
  balanceAfterToman: bigint('balance_after_toman', { mode: 'bigint', unsigned: true }).notNull(),
  createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, t => [
  uniqueIndex('demo_wallet_user_request_unique').on(t.userId, t.requestId),
  index('demo_wallet_user_id_idx').on(t.userId, t.id),
  check('demo_wallet_amount_range', sql`${t.amountToman} >= 10000 AND ${t.amountToman} <= 10000000`)
]);
