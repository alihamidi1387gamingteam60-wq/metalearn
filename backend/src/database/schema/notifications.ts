import {sql} from 'drizzle-orm';
import {char,datetime,index,mysqlEnum,mysqlTable,primaryKey,text,varchar} from 'drizzle-orm/mysql-core';
import {users} from './auth.js';

/** Store the message once; the public delivery policy is not yet implemented. */
export const notifications = mysqlTable('notifications', {
  id:char('id',{length:36}).primaryKey(),
  audience:mysqlEnum('audience',['targeted','public']).notNull(),
  senderId:char('sender_id',{length:36}).notNull(),
  senderName:varchar('sender_name',{length:120}).notNull(),
  message:text('message').notNull(),
  createdAt:datetime('created_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
});
export const notificationRecipients = mysqlTable('notification_recipients', {
  notificationId:char('notification_id',{length:36}).notNull().references(()=>notifications.id,{onDelete:'cascade'}),
  userId:char('user_id',{length:36}).notNull().references(()=>users.id,{onDelete:'cascade'})
},t=>[primaryKey({columns:[t.notificationId,t.userId]}),index('notification_recipients_user_idx').on(t.userId,t.notificationId)]);
