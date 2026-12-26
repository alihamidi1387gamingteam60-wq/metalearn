import {randomUUID} from 'node:crypto';
import type {PoolConnection} from 'mysql2/promise';

/** Persist one private notification and its exact recipients within the caller's transaction. */
export async function createTargetedNotification(conn:PoolConnection,senderId:string,senderName:string,message:string,recipients:readonly string[]):Promise<void> {
 const unique=[...new Set(recipients)];if(!unique.length)throw new Error('A private notification requires a recipient.');
 const id=randomUUID();
 await conn.execute("INSERT INTO notifications (id,audience,sender_id,sender_name,message) VALUES (?,'targeted',?,?,?)",[id,senderId,senderName,message]);
 for(const recipient of unique)await conn.execute('INSERT INTO notification_recipients (notification_id,user_id) VALUES (?,?)',[id,recipient]);
}
export function encodePrivateNotification(title:string,body:string):string {
 return 'metalearn-private-notification:v1:'+JSON.stringify({title,body});
}
