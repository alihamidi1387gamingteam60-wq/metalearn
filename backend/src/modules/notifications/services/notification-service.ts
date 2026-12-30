import {randomUUID} from 'node:crypto';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {parseDatetimeKeysetCursor} from '../../../support/datetime-keyset-cursor.js';
import {notificationCreateBody,notificationDeleteBody,notificationParams} from '../validators/notification-validators.js';

type Actor={userId:string;sessionId:string};
export class NotificationAccessError extends Error {}
export class NotificationCursorError extends Error {}
export class NotificationInputError extends Error {}
export class NotificationNotFoundError extends Error {}
// New public notifications are versioned in the existing message column. Historical
// targeted messages remain plain text unless they use the private envelope.
const publicPrefix='metalearn-notification:v1:',privatePrefix='metalearn-private-notification:v1:';
function decodeMessage(audience:string,message:string):{title:string|null;message:string} {
 const prefix=audience==='public'?publicPrefix:audience==='targeted'?privatePrefix:null;
 if(prefix&&message.startsWith(prefix))try {
  const value:unknown=JSON.parse(message.slice(prefix.length));
  if(value&&typeof value==='object'&&'title' in value&&'body' in value&&typeof value.title==='string'&&typeof value.body==='string')return {title:value.title,message:value.body};
 }catch{/* Preserve unrecognized historical data as plain text. */}
 return {title:null,message};
}
/** Locks and rechecks the current account, session, role and independently delegated grants. */
async function lockActor(conn:PoolConnection,actor:Actor) {
 const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
 if(owners.length!==1)throw new NotificationAccessError();
 const [sessions]=await conn.execute<RowDataPacket[]>("SELECT u.id,u.display_name AS senderName FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
 if(sessions.length!==1)throw new NotificationAccessError();
 if(owners[0].id===actor.userId)return {isOwner:true,isAdmin:false,canSend:true,canDelete:true,senderName:String(sessions[0].senderName)};
 const [roles]=await conn.execute<RowDataPacket[]>("SELECT role_id FROM user_role_assignments WHERE user_id=? AND role_id IN ('admin','teacher') FOR UPDATE",[actor.userId]);
 if(!roles.length)throw new NotificationAccessError();
 let canSend=false,canDelete=false;
 if(roles.some(row=>row.role_id==='admin')){
  const [grants]=await conn.execute<RowDataPacket[]>("SELECT permission FROM admin_permission_grants WHERE user_id=? AND permission IN ('notifications:send','notifications:delete') FOR UPDATE",[actor.userId]);canSend=grants.some(row=>row.permission==='notifications:send');canDelete=grants.some(row=>row.permission==='notifications:delete');
 }
 return {isOwner:false,isAdmin:roles.some(row=>row.role_id==='admin'),canSend,canDelete,senderName:String(sessions[0].senderName)};
}
// Use one visibility policy for the list, detail and deletion. Owner access is
// determined by the locked live owner record, never by a client-provided role.
function visibility(isOwner:boolean,isAdmin:boolean,userId:string):{sql:string;args:string[]} {
 if(isOwner)return {sql:'1=1',args:[]};
 const audience="(n.audience='public' OR (n.audience='targeted' AND (n.sender_id=? OR EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id=n.id AND r.user_id=?))))";
 // Compare in SQL to retain datetime(3) precision and use the current appointment on reappointment.
 const sinceAdmin="n.created_at >= (SELECT a.created_at FROM user_role_assignments a WHERE a.user_id=? AND a.role_id='admin')";
 return {sql:isAdmin?`(${audience} AND ${sinceAdmin})`:audience,args:isAdmin?[userId,userId,userId]:[userId,userId]};
}
export function createNotificationService(pool:Pool) {
 return {
  async list(actor:Actor,after:string|null) {
   const cursor=after?parseDatetimeKeysetCursor(after):null;if(after&&!cursor)throw new NotificationCursorError();
   const conn=await pool.getConnection();
   try {await conn.beginTransaction();try {
    const {isOwner,isAdmin,canSend,canDelete}=await lockActor(conn,actor);
    const scope=visibility(isOwner,isAdmin,actor.userId);const args:(string|number)[]=[actor.userId,...scope.args];if(cursor)args.push(cursor.createdAt,cursor.createdAt,cursor.id);args.push(8);
    // Administrators see only notifications from their current appointment onward.
    const [rows]=await conn.query<RowDataPacket[]>(`SELECT n.id,n.audience,n.message,n.sender_name AS senderName, EXISTS (SELECT 1 FROM notification_reads nr WHERE nr.notification_id=n.id AND nr.user_id=?) AS isRead, DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt, DATE_FORMAT(n.created_at,'%Y-%m-%d %H:%i:%s.%f') AS cursorTime FROM notifications n WHERE ${scope.sql} ${cursor?'AND (n.created_at < ? OR (n.created_at = ? AND n.id < ?))':''} ORDER BY n.created_at DESC,n.id DESC LIMIT ?`,args);
    const page=rows.slice(0,7),last=page.at(-1);await conn.commit();
    return {items:page.map(({id,audience,message,senderName,isRead})=>({id,title:decodeMessage(String(audience),String(message)).title,senderName,isRead:Number(isRead)===1})),nextCursor:rows.length>7&&last?`${last.cursorTime}~${last.id}`:null,canSend,canDelete};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async unreadCount(actor:Actor) {
   const conn=await pool.getConnection();try{await conn.beginTransaction();try{
    const {isOwner,isAdmin}=await lockActor(conn,actor);const scope=visibility(isOwner,isAdmin,actor.userId);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM notifications n WHERE ${scope.sql} AND NOT EXISTS (SELECT 1 FROM notification_reads nr WHERE nr.notification_id=n.id AND nr.user_id=?)`,[...scope.args,actor.userId]);
    await conn.commit();return {count:Number(rows[0].total)};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async markRead(actor:Actor,id:string) {
   if(notificationParams.validate({id}).error)throw new NotificationInputError();
   const conn=await pool.getConnection();try{await conn.beginTransaction();let committing=false;try{
    const {isOwner,isAdmin}=await lockActor(conn,actor);const scope=visibility(isOwner,isAdmin,actor.userId);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT n.id FROM notifications n WHERE n.id=? AND ${scope.sql} FOR UPDATE`,[id,...scope.args]);
    if(rows.length!==1)throw new NotificationNotFoundError();
    await conn.execute('INSERT INTO notification_reads (notification_id,user_id) VALUES (?,?) ON DUPLICATE KEY UPDATE notification_id=VALUES(notification_id)',[id,actor.userId]);
    committing=true;await conn.commit();return {read:true};
   }catch(error){if(!committing)await conn.rollback();throw error}}finally{conn.release()}
  },
  async detail(actor:Actor,id:string) {
   if(notificationParams.validate({id}).error)throw new NotificationInputError();
   const conn=await pool.getConnection();try{await conn.beginTransaction();try{
    const {isOwner,isAdmin,canDelete}=await lockActor(conn,actor);const scope=visibility(isOwner,isAdmin,actor.userId);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT n.id,n.audience,n.message,n.sender_name AS senderName,DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s.%f') AS createdAt FROM notifications n WHERE n.id=? AND ${scope.sql}`,[id,...scope.args]);
    if(rows.length!==1)throw new NotificationNotFoundError();const row=rows[0];
    // Resolve current recipients only after authorizing the notification itself.
    let recipients:{id:string;displayName:string}[]|null=null;
    if(row.audience==='targeted'){
     const [people]=await conn.execute<RowDataPacket[]>('SELECT u.id,u.display_name AS displayName FROM notification_recipients r JOIN users u ON u.id=r.user_id WHERE r.notification_id=? ORDER BY u.display_name,u.id',[id]);
     recipients=people.map(person=>({id:String(person.id),displayName:String(person.displayName)}));
    }
    await conn.commit();
    return {id:row.id,audience:row.audience,...decodeMessage(String(row.audience),String(row.message)),senderName:row.senderName,createdAt:row.createdAt,recipients,canDelete};
   }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async remove(actor:Actor,id:string,raw:unknown) {
   if(notificationParams.validate({id}).error||notificationDeleteBody.validate(raw,{convert:false}).error)throw new NotificationInputError();
   const conn=await pool.getConnection();try{await conn.beginTransaction();let committing=false;try{
    const {isOwner,isAdmin,canDelete}=await lockActor(conn,actor);if(!canDelete)throw new NotificationAccessError();const scope=visibility(isOwner,isAdmin,actor.userId);
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT n.id FROM notifications n WHERE n.id=? AND ${scope.sql} FOR UPDATE`,[id,...scope.args]);
    if(rows.length!==1)throw new NotificationNotFoundError();
    await conn.execute('DELETE FROM notifications WHERE id=?',[id]);
    committing=true;await conn.commit();return {deleted:true};
   }catch(error){if(!committing)await conn.rollback();throw error}}finally{conn.release()}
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
