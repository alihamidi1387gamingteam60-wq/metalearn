import {randomUUID} from 'node:crypto';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
import {notificationCreateBody} from '../validators/notification-validators.js';

type Actor={userId:string;sessionId:string};
export class NotificationAccessError extends Error {}
export class NotificationCursorError extends Error {}
export class NotificationInputError extends Error {}
// New public notifications are versioned in the existing message column. Historical
// targeted messages remain plain text and are never interpreted as structured data.
const publicPrefix='metalearn-notification:v1:';
function decodeMessage(audience:string,message:string):{title:string|null;message:string} {
 if(audience==='public'&&message.startsWith(publicPrefix))try {
  const value:unknown=JSON.parse(message.slice(publicPrefix.length));
  if(value&&typeof value==='object'&&'title' in value&&'body' in value&&typeof value.title==='string'&&typeof value.body==='string')return {title:value.title,message:value.body};
 }catch{/* Preserve unrecognized historical data as plain text. */}
 return {title:null,message};
}
/** Locks and rechecks the current account/session/role and independently delegated send grant. */
async function lockActor(conn:PoolConnection,actor:Actor) {
 const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
 if(owners.length!==1)throw new NotificationAccessError();
 const [sessions]=await conn.execute<RowDataPacket[]>("SELECT u.id,u.display_name AS senderName FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
 if(sessions.length!==1)throw new NotificationAccessError();
 if(owners[0].id===actor.userId)return {canSend:true,senderName:String(sessions[0].senderName)};
 const [roles]=await conn.execute<RowDataPacket[]>("SELECT role_id FROM user_role_assignments WHERE user_id=? AND role_id IN ('admin','teacher') FOR UPDATE",[actor.userId]);
 if(!roles.length)throw new NotificationAccessError();
 let canSend=false;
 if(roles.some(row=>row.role_id==='admin')){
  const [grants]=await conn.execute<RowDataPacket[]>("SELECT permission FROM admin_permission_grants WHERE user_id=? AND permission='notifications:send' FOR UPDATE",[actor.userId]);canSend=grants.length===1;
 }
 return {canSend,senderName:String(sessions[0].senderName)};
}
export function createNotificationService(pool:Pool) {
 return {
  async list(actor:Actor,after:string|null) {
   const cursor=after?parseDatetimeKeysetCursor(after):null;if(after&&!cursor)throw new NotificationCursorError();
   const conn=await pool.getConnection();
   try {await conn.beginTransaction();try {
    const {canSend}=await lockActor(conn,actor);
    const args:(string|number)[]=[actor.userId];if(cursor)args.push(cursor.createdAt,cursor.createdAt,cursor.id);args.push(8);
    // Public broadcasts apply to all currently eligible roles, including future appointments.
    const [rows]=await conn.query<RowDataPacket[]>(`SELECT n.id,n.audience,n.message,n.sender_name AS senderName, DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt, DATE_FORMAT(n.created_at,'%Y-%m-%d %H:%i:%s.%f') AS cursorTime FROM notifications n WHERE (n.audience='public' OR (n.audience='targeted' AND EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id=n.id AND r.user_id=?))) ${cursor?'AND (n.created_at < ? OR (n.created_at = ? AND n.id < ?))':''} ORDER BY n.created_at DESC,n.id DESC LIMIT ?`,args);
    const page=rows.slice(0,7),last=page.at(-1);await conn.commit();
    return {items:page.map(({id,audience,message,senderName,createdAt})=>({id,...decodeMessage(String(audience),String(message)),senderName,createdAt})),nextCursor:rows.length>7&&last?`${last.cursorTime}~${last.id}`:null,canSend};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async send(actor:Actor,raw:unknown) {
   const {value,error}=notificationCreateBody.validate(raw,{convert:false});if(error)throw new NotificationInputError();
   const conn=await pool.getConnection();try{await conn.beginTransaction();let committing=false;try {
    const {canSend,senderName}=await lockActor(conn,actor);if(!canSend)throw new NotificationAccessError();
    const id=randomUUID(),message=publicPrefix+JSON.stringify({title:value.title,body:value.message});
    await conn.execute("INSERT INTO notifications (id,audience,sender_id,sender_name,message) VALUES (?,'public',?,?,?)",[id,actor.userId,senderName,message]);
    committing=true;await conn.commit();return {id};
   }catch(error){if(!committing)await conn.rollback();throw error}}finally{conn.release()}
  }
 };
}
export type NotificationService=ReturnType<typeof createNotificationService>;
