import {sql} from 'drizzle-orm';
import {char,datetime,index,mysqlTable,text,varchar} from 'drizzle-orm/mysql-core';
import {users} from './auth.js';

/** Private messages remain independent of the source content and the sender's account. */
export const privateNotifications = mysqlTable('private_notifications', {
  id:char('id',{length:36}).primaryKey(),
  recipientId:char('recipient_id',{length:36}).notNull().references(()=>users.id,{onDelete:'cascade'}),
  senderId:char('sender_id',{length:36}).notNull(),
  senderName:varchar('sender_name',{length:120}).notNull(),
  message:text('message').notNull(),
  createdAt:datetime('created_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
},t=>[index('private_notifications_recipient_created_idx').on(t.recipientId,t.createdAt,t.id)]);
