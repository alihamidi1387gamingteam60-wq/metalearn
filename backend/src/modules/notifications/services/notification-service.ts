import type {Pool,RowDataPacket} from 'mysql2/promise';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';

type Actor={userId:string;sessionId:string};
export class NotificationAccessError extends Error {}
export class NotificationCursorError extends Error {}
/** Read only deliveries explicitly targeted to the current eligible account. */
export function createNotificationService(pool:Pool) {
 return {
  async list(actor:Actor,after:string|null) {
   const cursor=after?parseDatetimeKeysetCursor(after):null;if(after&&!cursor)throw new NotificationCursorError();
   const conn=await pool.getConnection();
   try {await conn.beginTransaction();try {
    // Serialize against role changes and independently recheck live session and role.
    const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
    if(owners.length!==1)throw new NotificationAccessError();
    const [sessions]=await conn.execute<RowDataPacket[]>("SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
    if(sessions.length!==1)throw new NotificationAccessError();
    if(owners[0].id!==actor.userId){const [roles]=await conn.execute<RowDataPacket[]>("SELECT role_id FROM user_role_assignments WHERE user_id=? AND role_id IN ('admin','teacher') FOR UPDATE",[actor.userId]);if(!roles.length)throw new NotificationAccessError()}
    const args:(string|number)[]=[actor.userId];if(cursor)args.push(cursor.createdAt,cursor.createdAt,cursor.id);args.push(8);
    const [rows]=await conn.query<RowDataPacket[]>(`SELECT n.id,n.message,n.sender_name AS senderName, DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt, DATE_FORMAT(n.created_at,'%Y-%m-%d %H:%i:%s.%f') AS cursorTime FROM notifications n JOIN notification_recipients r ON r.notification_id=n.id WHERE r.user_id=? AND n.audience='targeted' ${cursor?'AND (n.created_at < ? OR (n.created_at = ? AND n.id < ?))':''} ORDER BY n.created_at DESC,n.id DESC LIMIT ?`,args);
    const page=rows.slice(0,7),last=page.at(-1);await conn.commit();
    return {items:page.map(({id,message,senderName,createdAt})=>({id,message,senderName,createdAt})),nextCursor:rows.length>7&&last?`${last.cursorTime}~${last.id}`:null};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  }
 };
}
export type NotificationService=ReturnType<typeof createNotificationService>;
