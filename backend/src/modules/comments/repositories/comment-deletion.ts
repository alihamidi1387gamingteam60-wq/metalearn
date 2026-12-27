import type {PoolConnection,RowDataPacket} from 'mysql2/promise';

interface CommentRow extends RowDataPacket {id:string;parentId:string|null;authorId:string}

/** Caller must hold the podcast row lock. Comment writers must take the same lock
 * before inserting. Deletes descendants first; any inconsistent cycle fails closed. */
export async function deletePodcastCommentTrees(conn:PoolConnection,podcastId:string,authorId?:string,rootId?:string):Promise<void> {
 const [rows]=await conn.execute<CommentRow[]>('SELECT id,parent_id AS parentId,author_id AS authorId FROM comments WHERE podcast_id=? FOR UPDATE',[podcastId]);
 if(!rows.length)return;
 const byId=new Map(rows.map(row=>[row.id,row])),children=new Map<string,string[]>();
 for(const row of rows)if(row.parentId){if(!byId.has(row.parentId))throw new Error('Inconsistent comment parent');const list=children.get(row.parentId)??[];list.push(row.id);children.set(row.parentId,list)}
 const selected=new Set<string>(),stack=rootId?(byId.has(rootId)?[rootId]:[]):rows.filter(row=>!authorId||row.authorId===authorId).map(row=>row.id);
 while(stack.length){const id=stack.pop()!;if(selected.has(id))continue;selected.add(id);for(const child of children.get(id)??[])stack.push(child)}
 const pendingChildren=new Map<string,number>();
 for(const id of selected)pendingChildren.set(id,(children.get(id)??[]).filter(child=>selected.has(child)).length);
 let leaves=[...selected].filter(id=>pendingChildren.get(id)===0),removed=0;
 while(leaves.length){
  for(let offset=0;offset<leaves.length;offset+=100){const batch=leaves.slice(offset,offset+100);await conn.execute(`DELETE FROM comments WHERE podcast_id=? AND id IN (${batch.map(()=>'?').join(',')})`,[podcastId,...batch])}
  const next:string[]=[];for(const id of leaves){removed++;const parent=byId.get(id)?.parentId;if(parent&&selected.has(parent)){const count=pendingChildren.get(parent)!-1;pendingChildren.set(parent,count);if(count===0)next.push(parent)}}leaves=next;
 }
 if(removed!==selected.size)throw new Error('Cyclic comment tree');
}

/** Caller must lock the author account before calling; writers lock that same account. */
export async function deleteAuthorCommentTrees(conn:PoolConnection,authorId:string):Promise<void> {
 const [targets]=await conn.execute<RowDataPacket[]>('SELECT DISTINCT podcast_id AS podcastId FROM comments WHERE author_id=? AND podcast_id IS NOT NULL ORDER BY podcast_id',[authorId]);
 for(const row of targets){const podcastId=String(row.podcastId);const [locked]=await conn.execute<RowDataPacket[]>('SELECT id FROM podcasts WHERE id=? FOR UPDATE',[podcastId]);if(locked.length)await deletePodcastCommentTrees(conn,podcastId,authorId)}
}
