import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {isMissingPodcastCommentPinTable} from './podcast-comment-pin-table.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export class CommentReadError extends Error {constructor(readonly code:'INVALID'|'NOT_FOUND'){super(code)}}
async function assertPublicAncestors(conn:PoolConnection,podcastId:string,parentId:string|null){
 let parent=parentId;const seen=new Set<string>();
 while(parent){if(seen.has(parent)||seen.size>=10)throw new CommentReadError('NOT_FOUND');seen.add(parent);
  const [rows]:[RowDataPacket[],unknown]=await conn.execute<RowDataPacket[]>("SELECT parent_id AS parentId FROM comments WHERE id=? AND podcast_id=? AND status='approved'",[parent,podcastId]);
  if(rows.length!==1)throw new CommentReadError('NOT_FOUND');parent=(rows[0].parentId as string|null)??null;
 }
}
/** Resolve a photo only for a currently public comment and public ancestor chain. */
export async function publicCommentPhotoKey(pool:Pool,podcastId:string,commentId:string):Promise<string|null>{
 if(!uuid.test(podcastId)||!uuid.test(commentId))throw new CommentReadError('NOT_FOUND');
 const conn=await pool.getConnection();try{await conn.beginTransaction();try{
  const [publication]=await conn.execute<RowDataPacket[]>('SELECT p.author_id AS authorId FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.id=? LOCK IN SHARE MODE',[podcastId]);
  if(!publication.length)throw new CommentReadError('NOT_FOUND');
  const [rows]=await conn.execute<RowDataPacket[]>("SELECT c.parent_id AS parentId,u.avatar_photo_key AS photoKey FROM comments c JOIN users u ON u.id=c.author_id WHERE c.id=? AND c.podcast_id=? AND c.status='approved'",[commentId,podcastId]);
  if(rows.length!==1)throw new CommentReadError('NOT_FOUND');
  await assertPublicAncestors(conn,podcastId,rows[0].parentId??null);
  const key=typeof rows[0].photoKey==='string'?rows[0].photoKey:null;await conn.commit();return key;
 }catch(error){await conn.rollback();throw error}}finally{conn.release()}
}
/** Returns one page of direct children. Callers navigate by parent and cursor;
 * the entire ancestor chain must be public, even for a guessed comment ID. */
export function createPodcastCommentReader(pool:Pool){
 return async (podcastId:string,parentId:string|null,cursor:string|null)=>{
  if(!uuid.test(podcastId)||(parentId!==null&&!uuid.test(parentId))||(cursor!==null&&!uuid.test(cursor)))throw new CommentReadError('INVALID');
  const conn=await pool.getConnection();
  try {await conn.beginTransaction();try {
   // Shared lock serializes with publication changes, moderation, creation and deletion.
   const [publication]=await conn.execute<RowDataPacket[]>('SELECT p.author_id AS authorId FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.id=? LOCK IN SHARE MODE',[podcastId]);
   if(!publication.length)throw new CommentReadError('NOT_FOUND');
   await assertPublicAncestors(conn,podcastId,parentId);
   // Replies never have pins. If the optional pin migration is absent, root
   // comments remain readable without hiding unrelated SQL/schema errors.
   const queryPage=async(withPins:boolean)=>{
    let created:string|null=null,cursorPinned=0;
    const pinJoin=withPins?'LEFT JOIN podcast_comment_pins pin ON pin.podcast_id=c.podcast_id AND pin.comment_id=c.id':'';
    const pinned=withPins?'(pin.comment_id IS NOT NULL)':'0';
    if(cursor){const [c]=await conn.execute<RowDataPacket[]>(`SELECT DATE_FORMAT(c.created_at,'%Y-%m-%d %H:%i:%s.%f') AS created, ${pinned} AS pinned FROM comments c ${pinJoin} WHERE c.id=? AND c.podcast_id=? AND c.parent_id <=> ? AND c.status='approved'`,[cursor,podcastId,parentId]);if(!c.length)throw new CommentReadError('INVALID');created=String(c[0].created);cursorPinned=Number(c[0].pinned)===1?1:0}
    const comparison=parentId?'>':'<',order=parentId?'ASC':'DESC';
    const cursorFilter=withPins?`(? IS NULL OR (pin.comment_id IS NOT NULL)<? OR ((pin.comment_id IS NOT NULL)=? AND (c.created_at<? OR (c.created_at=? AND c.id<?))))`:`(? IS NULL OR c.created_at${comparison}? OR (c.created_at=? AND c.id${comparison}?))`;
    const cursorArgs=withPins?[created,cursorPinned,cursorPinned,created,created,cursor]:[created,created,created,cursor];
    const [rows]=await conn.execute<RowDataPacket[]>(`SELECT c.id,c.parent_id AS parentId,c.body,c.created_at AS createdAt,u.display_name AS authorName,u.avatar_id AS avatarId,(u.avatar_photo_key IS NOT NULL) AS hasPhoto,(c.author_id=p.author_id) AS highlighted,${pinned} AS pinned,
     CASE WHEN c.parent_id IS NULL OR u.account_status<>'active' THEN NULL
       WHEN EXISTS(SELECT 1 FROM platform_owner po WHERE po.singleton=1 AND po.user_id=c.author_id) THEN 'owner'
       WHEN EXISTS(SELECT 1 FROM user_role_assignments ar WHERE ar.user_id=c.author_id AND ar.role_id='admin') THEN 'admin'
       ELSE NULL END AS authorRole,
     EXISTS(SELECT 1 FROM comments child WHERE child.parent_id=c.id AND child.podcast_id=c.podcast_id AND child.status='approved') AS hasReplies
     FROM comments c JOIN users u ON u.id=c.author_id JOIN podcasts p ON p.id=c.podcast_id
     ${pinJoin}
     WHERE c.podcast_id=? AND c.parent_id <=> ? AND c.status='approved' AND ${cursorFilter}
     ORDER BY ${withPins?'(pin.comment_id IS NOT NULL) DESC,':''}c.created_at ${order},c.id ${order} LIMIT 8`,[podcastId,parentId,...cursorArgs]);
    return rows;
   };
   let rows:RowDataPacket[];
   if(parentId)rows=await queryPage(false);
   else try{rows=await queryPage(true)}catch(error){if(!isMissingPodcastCommentPinTable(error))throw error;rows=await queryPage(false)}
   const items=rows.slice(0,7).map(r=>({id:String(r.id),parentId:r.parentId??null,body:String(r.body),createdAt:r.createdAt,authorName:String(r.authorName),avatarId:Number.isInteger(r.avatarId)&&r.avatarId>=1&&r.avatarId<=8?r.avatarId:null,hasPhoto:Number(r.hasPhoto)===1,highlighted:Number(r.highlighted)===1,authorRole:r.authorRole==='owner'||r.authorRole==='admin'?r.authorRole:null,pinned:Number(r.pinned)===1,hasReplies:Number(r.hasReplies)===1}));
   await conn.commit();return {items,nextCursor:rows.length>7?items[items.length-1].id:null};
  }catch(error){await conn.rollback();throw error}}
  finally{conn.release()}
 };
}
