import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deletePodcastCommentTrees,deleteAuthorCommentTrees} from '../dist/modules/comments/repositories/comment-deletion.js';
function fixture(initial){const rows=initial.map(row=>({...row})),calls=[];return {rows,calls,conn:{async execute(sql,args){calls.push([sql,args]);if(sql.startsWith('SELECT DISTINCT podcast_id'))return [[...new Set(rows.filter(r=>r.authorId===args[0]).map(r=>r.podcastId))].sort().map(podcastId=>({podcastId}))];if(sql==='SELECT id FROM podcasts WHERE id=? FOR UPDATE')return [[{id:args[0]}]];if(sql.startsWith('SELECT id,parent_id'))return [rows.filter(r=>r.podcastId===args[0]&&(!sql.includes('AND id=?')||r.id===args[1])&&(!sql.includes('parent_id IN')||args.slice(1).includes(r.parentId))).map(({id,parentId,authorId})=>({id,parentId,authorId}))];if(sql.startsWith('DELETE FROM comments')){const ids=new Set(args.slice(1));for(const row of rows)if(row.podcastId===args[0]&&row.parentId&&ids.has(row.parentId)&&!ids.has(row.id))throw Error('foreign key');for(let i=rows.length-1;i>=0;i--)if(rows[i].podcastId===args[0]&&ids.has(rows[i].id))rows.splice(i,1);return [{affectedRows:ids.size}]}throw Error(sql)}}}}
test('account cleanup deletes authored replies and all descendants while preserving unrelated branches',async()=>{
 const f=fixture([{id:'a',podcastId:'p',authorId:'other',parentId:null},{id:'b',podcastId:'p',authorId:'user',parentId:'a'},{id:'c',podcastId:'p',authorId:'other',parentId:'b'},{id:'d',podcastId:'p',authorId:'other',parentId:'c'},{id:'e',podcastId:'p',authorId:'other',parentId:'a'},{id:'f',podcastId:'q',authorId:'user',parentId:null},{id:'g',podcastId:'q',authorId:'other',parentId:'f'}]);
 await deleteAuthorCommentTrees(f.conn,'user');assert.deepEqual(f.rows.map(r=>r.id),['a','e']);const deletes=f.calls.filter(x=>x[0].startsWith('DELETE FROM comments'));assert.deepEqual(deletes.map(x=>x[1]),[['p','d'],['p','c'],['p','b'],['q','g'],['q','f']]);assert.ok(f.calls.some(([sql])=>sql==='SELECT id FROM podcasts WHERE id=? FOR UPDATE'));
});
test('podcast cleanup deletes all branches from leaves upwards and fails on cycles',async()=>{
 const f=fixture([{id:'a',podcastId:'p',authorId:'u',parentId:null},{id:'b',podcastId:'p',authorId:'v',parentId:'a'},{id:'c',podcastId:'p',authorId:'v',parentId:'a'}]);await deletePodcastCommentTrees(f.conn,'p');assert.equal(f.rows.length,0);const deletions=f.calls.filter(x=>x[0].startsWith('DELETE')).map(x=>x[1]);assert.deepEqual(new Set(deletions[0]),new Set(['p','b','c']));assert.deepEqual(deletions[1],['p','a']);
 const bad=fixture([{id:'x',podcastId:'p',authorId:'u',parentId:'y'},{id:'y',podcastId:'p',authorId:'u',parentId:'x'}]);await assert.rejects(deletePodcastCommentTrees(bad.conn,'p'),/Cyclic/);assert.equal(bad.rows.length,2);
});

test('real SQLite foreign keys enforce bottom-up deletion with unrelated reply preserved',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;CREATE TABLE podcasts(id TEXT PRIMARY KEY);CREATE TABLE comments(id TEXT PRIMARY KEY,podcast_id TEXT NOT NULL REFERENCES podcasts(id),parent_id TEXT REFERENCES comments(id),author_id TEXT NOT NULL);INSERT INTO podcasts VALUES('p');INSERT INTO comments VALUES('a','p',NULL,'other'),('b','p','a','user'),('c','p','b','other'),('d','p','c','third'),('e','p','a','other');`);
 const conn={async execute(sql,args){const statement=db.prepare(sql.replace(/ FOR UPDATE$/,''));if(sql.startsWith('SELECT'))return [statement.all(...args)];return [statement.run(...args)]}};
 try{db.exec('BEGIN');await deleteAuthorCommentTrees(conn,'user');db.exec('COMMIT');assert.deepEqual(db.prepare('SELECT id FROM comments ORDER BY id').all().map(row=>row.id),['a','e'])}finally{db.close()}
});

test('single comment deletion queries only its subtree and preserves other branches',async()=>{
 const f=fixture([{id:'a',podcastId:'p',authorId:'u',parentId:null},{id:'b',podcastId:'p',authorId:'v',parentId:'a'},{id:'c',podcastId:'p',authorId:'u',parentId:'b'},{id:'d',podcastId:'p',authorId:'v',parentId:'a'}]);
 await deletePodcastCommentTrees(f.conn,'p',undefined,'b');assert.deepEqual(f.rows.map(r=>r.id),['a','d']);assert.deepEqual(f.calls.filter(([sql])=>sql.startsWith('DELETE')).map(([,args])=>args),[['p','c'],['p','b']]);assert.ok(!f.calls.some(([sql])=>sql==='SELECT id,parent_id AS parentId,author_id AS authorId FROM comments WHERE podcast_id=? FOR UPDATE'));
});

test('single subtree deletion respects actual SQLite foreign keys',async()=>{
 const {DatabaseSync}=await import('node:sqlite'),db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;CREATE TABLE comments(id TEXT PRIMARY KEY,podcast_id TEXT NOT NULL,parent_id TEXT REFERENCES comments(id),author_id TEXT NOT NULL);INSERT INTO comments VALUES('a','p',NULL,'x'),('b','p','a','x'),('c','p','b','y'),('d','p','a','z');`);
 const conn={async execute(sql,args){const statement=db.prepare(sql.replace(/ FOR UPDATE$/,''));if(sql.startsWith('SELECT'))return [statement.all(...args)];return [{affectedRows:Number(statement.run(...args).changes)}]}};
 try{db.exec('BEGIN');await deletePodcastCommentTrees(conn,'p',undefined,'b');db.exec('COMMIT');assert.deepEqual(db.prepare('SELECT id FROM comments ORDER BY id').all().map(row=>row.id),['a','d'])}finally{db.close()}
});
