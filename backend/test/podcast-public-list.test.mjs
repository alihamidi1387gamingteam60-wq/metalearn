import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createPodcastPublicListRoutes} from '../dist/modules/cms/content/podcasts/routes/podcast-public-list-routes.js';

test('public latest list selects only published revisions and returns minimal bounded data',async()=>{
 let fail=false,queries=0;const pool={async query(sql){queries++;assert.match(sql,/FROM podcast_publications pub/);assert.match(sql,/r\.id=pub\.revision_id AND r\.podcast_id=pub\.podcast_id/);assert.match(sql,/ORDER BY ranked\.episodeNumber DESC LIMIT 6/);assert.match(sql,/ROW_NUMBER\(\) OVER \(ORDER BY p\.created_at ASC, p\.id ASC\)/);assert.doesNotMatch(sql,/working|audio_key|cover_key|email/);if(fail)throw Error('db');return [[{id:'id',title:'Title',authorName:'Author',episodeNumber:'12',secret:'never expose'}]]}};
 const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));app.use((err,req,res,next)=>res.sendStatus(503));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try{let r=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/latest`);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{data:[{id:'id',title:'Title',authorName:'Author',episodeNumber:12}]});fail=true;r=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/latest`);assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(queries,2)}finally{await new Promise(resolve=>server.close(resolve))}
});

test('public details resolve immutable id, rank only published podcasts and never expose private revision keys',async()=>{
 const id='11111111-1111-4111-8111-111111111111',revision='22222222-2222-4222-8222-222222222222';let calls=0,missing=false;
 const pool={async execute(sql,args){calls++;assert.doesNotMatch(sql,/working_copies|audio_key|cover_key/);assert.equal(args[0],id);if(sql.includes('WHERE ranked.id=?')){assert.match(sql,/FROM podcast_publications pub/);assert.match(sql,/WHERE ranked.id=\?/);return [missing?[]:[{id,revisionId:revision,title:'Public',description:'Text',authorName:'Name',authorAvatarId:3,authorHasPhoto:1,publishedAt:'2026-01-01',episodeNumber:'7',secret:'private'}]]}assert.deepEqual(args,[id,revision]);if(sql.includes('podcast_related')){assert.match(sql,/source_pub.revision_id=rel.revision_id/);assert.match(sql,/JOIN podcast_publications target_pub/);assert.match(sql,/ORDER BY rel.position LIMIT 4/);return [[{id:'33333333-3333-4333-8333-333333333333',title:'Related',authorName:'Writer',episodeNumber:'3',secret:'hidden'}]]}assert.match(sql,/JOIN podcast_publications pub/);return [[{name:'#test'}]]}};
 const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api/v1/podcasts/detail/`;
 try{let r=await fetch(base+id);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{data:{id,title:'Public',description:'Text',authorName:'Name',authorAvatarId:3,authorHasPhoto:true,publishedAt:'2026-01-01',episodeNumber:7,tags:['#test'],related:[{id:'33333333-3333-4333-8333-333333333333',title:'Related',authorName:'Writer',episodeNumber:3}]}});const before=calls;r=await fetch(base+'bad');assert.equal(r.status,404);assert.equal(calls,before);missing=true;r=await fetch(base+id);assert.equal(r.status,404);assert.equal(calls,before+1)}finally{await new Promise(r=>server.close(r))}
});

test('neighbors are bounded to published revisions and ordered by episode number',async()=>{
 const id='11111111-1111-4111-8111-111111111111',previous='22222222-2222-4222-8222-222222222222',next='33333333-3333-4333-8333-333333333333';let count=0,missing=false,edge=false;
 const pool={async execute(sql,args){count++;assert.deepEqual(args,[id]);assert.match(sql,/FROM podcast_publications pub/);assert.match(sql,/LAG\(pub\.podcast_id\) OVER \(ORDER BY p\.created_at ASC,p\.id ASC\)/);assert.match(sql,/LEAD\(pub\.podcast_id\) OVER \(ORDER BY p\.created_at ASC,p\.id ASC\)/);assert.match(sql,/r\.id=pub\.revision_id AND r\.podcast_id=pub\.podcast_id/);assert.doesNotMatch(sql,/working_copies|audio_key|cover_key|email/);return [missing?[]:[{previousId:edge?null:previous,previousTitle:edge?null:'Episode 1',nextId:next,nextTitle:'Episode 3',secret:'private'}]]}};
 const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api/v1/podcasts/neighbors/`;
 try{let response=await fetch(base+id);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(await response.json(),{data:{previous:{id:previous,title:'Episode 1'},next:{id:next,title:'Episode 3'}}});edge=true;response=await fetch(base+id);assert.deepEqual(await response.json(),{data:{previous:null,next:{id:next,title:'Episode 3'}}});missing=true;response=await fetch(base+id);assert.equal(response.status,404);const before=count;response=await fetch(base+'invalid');assert.equal(response.status,404);assert.equal(count,before)}finally{await new Promise(r=>server.close(r))}
});

test('real SQL neighbors match displayed episode ranks even when publication dates differ',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const {findPublicPodcast,findPublicPodcastNeighbors,listLatestPublicPodcasts}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-public-list-repository.js');
 const db=new DatabaseSync(':memory:');db.exec(`
 CREATE TABLE podcasts (id TEXT PRIMARY KEY, author_id TEXT, created_at TEXT);
 CREATE TABLE podcast_publications (podcast_id TEXT PRIMARY KEY, revision_id TEXT, published_at TEXT);
 CREATE TABLE podcast_revisions (id TEXT PRIMARY KEY,podcast_id TEXT,title TEXT,description TEXT);
 CREATE TABLE users (id TEXT PRIMARY KEY,display_name TEXT,avatar_id INTEGER,avatar_photo_key TEXT);
 CREATE TABLE podcast_revision_tags (revision_id TEXT,tag_id TEXT);
 CREATE TABLE podcast_tags (id TEXT PRIMARY KEY,name TEXT);
 CREATE TABLE podcast_related (revision_id TEXT,podcast_id TEXT,position INTEGER,related_podcast_id TEXT);
 INSERT INTO users VALUES ('u','Author',NULL,NULL);
 INSERT INTO podcasts VALUES ('a','u','2026-01-01'),('b','u','2026-01-02'),('c','u','2026-01-02'),('d','u','2026-01-03');
 INSERT INTO podcast_revisions VALUES ('ra','a','Episode A',NULL),('rb','b','Episode B',NULL),('rc','c','Episode C',NULL),('rd','d','Unpublished',NULL);
 INSERT INTO podcast_publications VALUES ('a','ra','2026-04-01'),('b','rb','2026-03-01'),('c','rc','2026-02-01');
 INSERT INTO podcast_related VALUES ('ra','a',1,'c'),('ra','a',2,'d'),('ra','a',3,'b'),('unpublished-revision','a',1,'b');`);
 const pool={async execute(sql,args){return [db.prepare(sql).all(...args)]},async query(sql){return [db.prepare(sql).all()]}};
 try{
  assert.deepEqual((await listLatestPublicPodcasts(pool)).map(x=>x.episodeNumber),[3,2,1]);
  for(const [id,rank,previous,next] of [['a',1,null,'b'],['b',2,'a','c'],['c',3,'b',null]]){
   const detail=await findPublicPodcast(pool,id),neighbors=await findPublicPodcastNeighbors(pool,id);assert.equal(detail.episodeNumber,rank);assert.equal(neighbors.previous?.id??null,previous);assert.equal(neighbors.next?.id??null,next);
  }
  assert.equal(await findPublicPodcastNeighbors(pool,'d'),null);assert.deepEqual((await findPublicPodcast(pool,'a')).related.map(x=>[x.id,x.episodeNumber]),[['c',3],['b',2]]);
  db.exec("DELETE FROM podcast_publications WHERE podcast_id='b'");assert.deepEqual((await listLatestPublicPodcasts(pool)).map(x=>x.id),['c','a']);assert.deepEqual((await findPublicPodcast(pool,'a')).related.map(x=>x.id),['c']);assert.equal((await findPublicPodcast(pool,'c')).episodeNumber,2);assert.equal((await findPublicPodcastNeighbors(pool,'a')).next.id,'c');assert.equal((await findPublicPodcastNeighbors(pool,'c')).previous.id,'a');
 }finally{db.close()}
});

test('latest six follow episode creation order, including timestamp ties and edited old episodes',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const {listLatestPublicPodcasts}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-public-list-repository.js');const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE podcasts (id TEXT PRIMARY KEY,author_id TEXT,created_at TEXT);CREATE TABLE podcast_publications (podcast_id TEXT,revision_id TEXT,published_at TEXT);CREATE TABLE podcast_revisions (id TEXT,podcast_id TEXT,title TEXT);CREATE TABLE users (id TEXT,display_name TEXT);INSERT INTO users VALUES ('u','Author');`);
 const add=db.prepare('INSERT INTO podcasts VALUES (?,?,?)'),rev=db.prepare('INSERT INTO podcast_revisions VALUES (?,?,?)'),pub=db.prepare('INSERT INTO podcast_publications VALUES (?,?,?)');
 for(let i=1;i<=9;i++){const id=String(i);add.run(id,'u',i===8?'2026-01-07':`2026-01-${String(i).padStart(2,'0')}`);rev.run(`r${id}`,id,`Episode ${id}`);if(i!==9)pub.run(id,`r${id}`,i===1?'2027-01-01':'2026-01-01')}
 try{const items=await listLatestPublicPodcasts({async query(sql){return [db.prepare(sql).all()]}});assert.deepEqual(items.map(x=>x.id),['8','7','6','5','4','3']);assert.deepEqual(items.map(x=>x.episodeNumber),[8,7,6,5,4,3])}finally{db.close()}
});

test('published archive is bounded, cursor-paginated, keeps ranks and excludes drafts',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const {listPublicPodcastPage}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-public-list-repository.js');const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE podcasts (id TEXT PRIMARY KEY,author_id TEXT,created_at TEXT);CREATE TABLE podcast_publications (podcast_id TEXT,revision_id TEXT);CREATE TABLE podcast_revisions (id TEXT,podcast_id TEXT,title TEXT,description TEXT);CREATE TABLE users (id TEXT,display_name TEXT);INSERT INTO users VALUES ('u','Author');`);
 const id=i=>`11111111-1111-4111-8111-${String(i).padStart(12,'0')}`,add=db.prepare('INSERT INTO podcasts VALUES (?,?,?)'),rev=db.prepare('INSERT INTO podcast_revisions VALUES (?,?,?,?)'),pub=db.prepare('INSERT INTO podcast_publications VALUES (?,?)');
 for(let i=1;i<=16;i++){add.run(id(i),'u',`2026-01-${String(Math.ceil(i/2)).padStart(2,'0')}`);rev.run(`r${i}`,id(i),`Episode ${i}`,i===15?'x'.repeat(300):`Description ${i}`);if(i!==16)pub.run(id(i),`r${i}`)}
 const pool={async execute(sql,args){return [db.prepare(sql).all(...args)]}};
 try{const first=await listPublicPodcastPage(pool,null);assert.equal(first.items.length,12);assert.equal(first.items[0].description,'x'.repeat(240)+'…');assert.equal(first.items[1].description,'Description 14');assert.deepEqual(first.items.map(x=>x.episodeNumber),Array.from({length:12},(_,i)=>15-i));assert.equal(first.nextCursor,id(4));assert.ok(!first.items.some(x=>x.id===id(16)));const last=await listPublicPodcastPage(pool,first.nextCursor);assert.deepEqual(last.items.map(x=>x.id),[id(3),id(2),id(1)]);assert.equal(last.nextCursor,null);db.prepare('DELETE FROM podcast_publications WHERE podcast_id=?').run(first.nextCursor);assert.equal(await listPublicPodcastPage(pool,first.nextCursor),null)}finally{db.close()}
});

test('archive route rejects malformed cursors and reports expired cursors without leaking data',async()=>{
 const id='11111111-1111-4111-8111-111111111111';let calls=0;const pool={async execute(sql,args){calls++;if(sql.includes('SELECT p.created_at'))return [[]];assert.match(sql,/FROM podcast_publications pub/);assert.doesNotMatch(sql,/audio_key|cover_key|working_copies/);return [[{id,title:'Public',description:'Published description',authorName:'Author',episodeNumber:'1',secret:'hidden'}]]}};
 const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api/v1/podcasts/all`;
 try{let r=await fetch(base);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{data:{items:[{id,title:'Public',description:'Published description',authorName:'Author',episodeNumber:1}],nextCursor:null}});const before=calls;r=await fetch(`${base}?cursor=bad`);assert.equal(r.status,400);assert.equal(calls,before);r=await fetch(`${base}?cursor=${id}`);assert.equal(r.status,409);assert.equal((await r.json()).error.code,'CURSOR_EXPIRED')}finally{await new Promise(r=>server.close(r))}
});

test('public stats endpoint exposes only publication totals and supports incomplete durations',async()=>{
 let missing=0;const pool={async execute(sql){assert.match(sql,/FROM podcast_publications pub/);assert.doesNotMatch(sql,/audio_key|cover_key|working_copies/);return [[{total:'2',durationMs:'19200000',missing,secret:'never expose'}]]}};const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const url=`http://127.0.0.1:${server.address().port}/api/v1/podcasts/stats`;let r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{data:{total:2,hours:5}});missing=1;r=await fetch(url);assert.deepEqual(await r.json(),{data:{total:2,hours:null}})}finally{await new Promise(r=>server.close(r))}
});

test('archive title search covers every published page, preserves episode ranks, and treats wildcards literally',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const {listPublicPodcastPage}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-public-list-repository.js');const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE podcasts(id TEXT PRIMARY KEY,author_id TEXT,created_at TEXT);CREATE TABLE podcast_publications(podcast_id TEXT,revision_id TEXT);CREATE TABLE podcast_revisions(id TEXT,podcast_id TEXT,title TEXT,description TEXT);CREATE TABLE users(id TEXT,display_name TEXT);INSERT INTO users VALUES('u','Author');`);
 const id=i=>`11111111-1111-4111-8111-${String(i).padStart(12,'0')}`,add=db.prepare('INSERT INTO podcasts VALUES(?,?,?)'),rev=db.prepare('INSERT INTO podcast_revisions VALUES(?,?,?,?)'),pub=db.prepare('INSERT INTO podcast_publications VALUES(?,?)');
 for(let i=1;i<=21;i++){add.run(id(i),'u',`2026-01-${String(Math.ceil(i/2)).padStart(2,'0')}`);rev.run(`r${i}`,id(i),i===21?'Draft match':i===20?'Title 100%':i===19?'Title under_score':i===18?'Title bang!':i<=15?`Match ${i}`:`Other ${i}`,'match in description');if(i!==21)pub.run(id(i),`r${i}`)}
 const pool={async execute(sql,args){return [db.prepare(sql).all(...args)]}};
 try{const first=await listPublicPodcastPage(pool,null,'Match');assert.equal(first.items.length,12);assert.equal(first.items[0].episodeNumber,15);assert.equal(first.nextCursor,id(4));const next=await listPublicPodcastPage(pool,first.nextCursor,'Match');assert.deepEqual(next.items.map(x=>x.episodeNumber),[3,2,1]);assert.equal(next.nextCursor,null);assert.deepEqual((await listPublicPodcastPage(pool,null,'%')).items.map(x=>x.title),['Title 100%']);assert.deepEqual((await listPublicPodcastPage(pool,null,'_')).items.map(x=>x.title),['Title under_score']);assert.deepEqual((await listPublicPodcastPage(pool,null,'!')).items.map(x=>x.title),['Title bang!']);assert.deepEqual((await listPublicPodcastPage(pool,null,'Draft')).items,[]);assert.deepEqual((await listPublicPodcastPage(pool,null,'description')).items,[])}finally{db.close()}
});

test('archive search validates query and parameterizes special characters',async()=>{
 let count=0;const pool={async execute(sql,args){count++;assert.match(sql,/ranked\.title LIKE \? ESCAPE '!'/);assert.equal(args[0],'%100!%!_!!%');return [[]]}};const app=express();app.use('/api/v1/podcasts',createPodcastPublicListRoutes(pool));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{const base=`http://127.0.0.1:${server.address().port}/api/v1/podcasts/all`;let r=await fetch(`${base}?q=${encodeURIComponent(' 100%_! ')}`);assert.equal(r.status,200);assert.deepEqual(await r.json(),{data:{items:[],nextCursor:null}});for(const query of ['q='+encodeURIComponent('x'.repeat(101)),'q=x&q=y','q=%00']){r=await fetch(`${base}?${query}`);assert.equal(r.status,400)}assert.equal(count,1)}finally{await new Promise(r=>server.close(r))}
});
