import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createPodcastOwnerService} from '../dist/modules/cms/content/podcasts/services/podcast-owner-service.js';
const audio='11111111-1111-4111-8111-111111111111',cover='22222222-2222-4222-8222-222222222222',actor={userId:'owner',sessionId:'session'};
function fixture({allowed=true,admin=false,activeAdmin=true,grants=[],authorId='author',submitterId=null,status='published',shared=false,uncertain=false}={}) {
  const events=[];const conn={async beginTransaction(){events.push('begin')},async commit(){events.push('commit');if(uncertain)throw Error('lost')},async rollback(){events.push('rollback')},release(){events.push('release')},async execute(sql,args){events.push(sql);
    if(sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
    if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [allowed?[{user_id:'owner'}]:[]];
    if(sql.startsWith('SELECT permission FROM admin_permission_grants'))return [grants.filter(g=>['podcasts:edit-others','podcasts:delete'].includes(g)).map(permission=>({permission}))];
    if(sql.includes('AS canDeleteOthers'))return [[{id:args[0],isOwner:allowed?1:0,isAdmin:!allowed&&activeAdmin?1:0,canDeleteOthers:admin?1:0}]];
    if(sql.includes('g.permission=?'))return [grants.includes(args[0])?[{id:'admin'}]:[]];
    if(sql.includes("JOIN user_role_assignments r")&&!sql.includes('admin_permission_grants'))return [activeAdmin?[{id:'admin'}]:[]];
    if(sql.includes("g.permission='podcasts:delete'"))return [admin?[{id:'admin'}]:[]];
    if(sql.startsWith('SELECT r.audio_key AS audioKey'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]];
    if(sql.includes('FROM podcasts p LEFT JOIN podcast_publications'))return [[{id:'id',revisionId:'rev',title:'Title',status,authorId,submitterId,feedback:'private review'}]];
    if(sql.startsWith('SELECT revision_id AS revisionId'))return [[]];
    if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:audio,audioFormat:'mp3',audioBytes:5,coverKey:cover}]];
    if(sql.startsWith('SELECT DISTINCT rt.tag_id'))return [[{id:'tag'}]];
    if(sql.startsWith('SELECT t.name'))return [[{name:'#one'}]];
    if(sql.startsWith('SELECT p.id,r.title'))return [[]];
    if(sql.startsWith('INSERT INTO podcast_publications'))return [{affectedRows:1}];
    if(sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql)
  }};return {events,pool:{async getConnection(){return conn},async execute(sql){events.push(sql);return [shared&&sql.includes('cover_key')?[{id:'shared'}]:[]]}}};
}
test('owner deletion removes references transactionally, cleans unshared files and preserves shared files',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'owner-podcast-'));try{await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');await writeFile(join(dir,'covers',`${cover}.webp`),'cover');
    const f=fixture({shared:true}),service=createPodcastOwnerService(f.pool,dir);assert.deepEqual(await service.remove(actor,'id','Title'),{cleanupComplete:true});
    assert.ok(f.events.some(q=>q.startsWith('DELETE FROM podcast_related WHERE podcast_id=? OR related_podcast_id=?')));assert.ok(f.events.some(q=>q.startsWith('DELETE FROM podcast_tags')));assert.ok(f.events.indexOf('commit')<f.events.findIndex(q=>q.startsWith('SELECT id FROM podcast_revisions WHERE')));
    await assert.rejects(readFile(join(dir,'audio',`${audio}.mp3`)),{code:'ENOENT'});assert.equal((await readFile(join(dir,'covers',`${cover}.webp`))).toString(),'cover');
  }finally{await rm(dir,{recursive:true,force:true})}
});
test('owner identity and title are rechecked and uncertain commits never remove media',async()=>{
  const denied=fixture({allowed:false});await assert.rejects(createPodcastOwnerService(denied.pool).remove(actor,'id','Title'),{code:'FORBIDDEN'});assert.ok(!denied.events.some(q=>q.startsWith('DELETE')));
  const mismatch=fixture();await assert.rejects(createPodcastOwnerService(mismatch.pool).remove(actor,'id','wrong'),{code:'CONFIRMATION'});assert.ok(!mismatch.events.some(q=>q.startsWith('DELETE')));
  const dir=await mkdtemp(join(tmpdir(),'owner-podcast-uncertain-'));try{const unknown=fixture({uncertain:true});await assert.rejects(createPodcastOwnerService(unknown.pool,dir).remove(actor,'id','Title'),{code:'UNCERTAIN'});assert.ok(!unknown.events.some(q=>q.startsWith('SELECT id FROM podcast_revisions WHERE')))}finally{await rm(dir,{recursive:true,force:true})}
});
test('cleanup failure is reported after deletion rather than claiming complete removal',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'owner-podcast-fail-'));try{await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await mkdir(join(dir,'audio',`${audio}.mp3`));const f=fixture();assert.deepEqual(await createPodcastOwnerService(f.pool,dir).remove(actor,'id','Title'),{cleanupComplete:false})}finally{await rm(dir,{recursive:true,force:true})}
});

test('related podcast details use publication data and include the author without private storage keys',async()=>{
  const {ownerPodcastDetail}=await import('../dist/modules/cms/content/podcasts/repositories/podcast-owner-repository.js');const queries=[];
  const conn={async execute(sql){queries.push(sql);if(sql.includes('FROM podcasts p LEFT JOIN'))return [[{id:'id',revisionId:'revision',title:'Title'}]];if(sql.startsWith('SELECT t.name'))return [[{name:'#tag'}]];if(sql.startsWith('SELECT p.id,r.title'))return [[{id:'related',title:'Related',authorName:'Author',coverKey:'private'}]];throw Error(sql)}};
  const result=await ownerPodcastDetail(conn,'id');assert.deepEqual(result.related,[{id:'related',title:'Related',authorName:'Author'}]);assert.ok(queries[2].includes('JOIN podcast_publications'));assert.ok(queries[2].includes('JOIN users u'));assert.equal('revisionId' in result,false);
});

test('admin deletion revalidates permission, publication and author inside the transaction',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'admin-podcast-delete-'));
  try {
    const adminActor={userId:'admin',sessionId:'session'};
    for(const options of [{allowed:false,admin:false},{allowed:false,admin:true,status:'pending'}]) {
      const f=fixture(options);await assert.rejects(createPodcastOwnerService(f.pool,dir).remove(adminActor,'id','Title'),{code:'FORBIDDEN'});assert.ok(!f.events.some(q=>q.startsWith('DELETE')));
    }
    const own=fixture({allowed:false,admin:false,authorId:'admin'});assert.deepEqual(await createPodcastOwnerService(own.pool,dir).remove(adminActor,'id','Title'),{cleanupComplete:true});
    const f=fixture({allowed:false,admin:true});
    assert.deepEqual(await createPodcastOwnerService(f.pool,dir).remove(adminActor,'id','Title'),{cleanupComplete:true});
    assert.ok(f.events.some(q=>q.includes("g.permission='podcasts:delete'")));
  } finally {await rm(dir,{recursive:true,force:true})}
});

test('admin details recheck separate permissions and never expose other private working copies or own review',async()=>{
 const adminActor={userId:'admin',sessionId:'session'};
 const access=(opts)=>createPodcastOwnerService(fixture({allowed:false,...opts}).pool);
 const publicDetail=await access({grants:['podcasts:update']}).detail(adminActor,'id');assert.equal(publicDetail.title,'Title');assert.equal(publicDetail.feedback,null);
 assert.equal(await access({grants:['podcasts:approve']}).detail(adminActor,'id'),null);
 assert.equal((await access({grants:[],authorId:'admin'}).detail(adminActor,'id')).title,'Title');
 assert.equal((await access({grants:['podcasts:delete']}).detail(adminActor,'id')).title,'Title');
 assert.equal(await access({grants:['podcasts:update'],status:'pending'}).detail(adminActor,'id'),null);
 assert.equal((await access({grants:['podcasts:approve'],status:'pending'}).detail(adminActor,'id',true)).title,'Title');
 assert.equal((await access({grants:['podcasts:approve'],status:'pending'}).media(adminActor,'id',true)).audioKey,audio);
 assert.equal((await access({grants:['podcasts:update']}).media(adminActor,'id')).coverKey,cover);
 assert.equal(await access({grants:['podcasts:update'],status:'pending'}).media(adminActor,'id',true),null);
 const own=access({grants:['podcasts:update'],status:'pending',authorId:'admin'});const ownDetail=await own.detail(adminActor,'id',true);assert.equal(ownDetail.reviewRevisionId,null);assert.equal(ownDetail.comparisonRevisionId,'rev');assert.equal((await own.media(adminActor,'id',true)).audioKey,audio);
 assert.equal(await access({grants:['podcasts:update'],status:'draft',authorId:'admin'}).detail(adminActor,'id',true),null);
 assert.equal((await access({grants:['podcasts:update','podcasts:approve'],status:'pending',authorId:'admin'}).detail(adminActor,'id',true)).reviewRevisionId,null);
 const submitted=await access({grants:['podcasts:update'],status:'pending',submitterId:'admin'}).detail(adminActor,'id',true);assert.equal(submitted.comparisonRevisionId,'rev');assert.equal(submitted.reviewRevisionId,null);
 assert.equal((await access({grants:['podcasts:approve'],status:'pending',authorId:'admin'}).detail(adminActor,'id',true)).reviewRevisionId,null);
 assert.equal(await access({grants:['podcasts:approve'],status:'draft'}).detail(adminActor,'id',true),null);
 assert.equal((await access({grants:['podcasts:approve'],status:'pending',authorId:'admin'}).media(adminActor,'id',true)).audioKey,audio);
 assert.equal(await access({grants:[],status:'pending'}).detail(adminActor,'id',true),null);
 assert.equal((await access({grants:[],status:'pending',authorId:'admin'}).detail(adminActor,'id',true)).reviewRevisionId,null);
 await assert.rejects(access({grants:[],activeAdmin:false}).detail(adminActor,'id',true),{code:'FORBIDDEN'});
});

test('approval rechecks grant, author, pending state and exact revision in the locked transaction',async()=>{
 const adminActor={userId:'admin',sessionId:'session'};
 for(const opts of [{allowed:false,grants:[]},{allowed:false,grants:['podcasts:approve'],authorId:'admin'},{allowed:true,authorId:'owner'}]){
  const f=fixture(opts),who=opts.allowed?actor:adminActor;await assert.rejects(createPodcastOwnerService(f.pool).approve(who,'id','rev'),{code:'FORBIDDEN'});assert.ok(!f.events.some(e=>e.startsWith('INSERT INTO podcast_publications')));
 }
 for(const [opts,revision] of [[{allowed:false,grants:['podcasts:approve'],status:'published'},'rev'],[{allowed:false,grants:['podcasts:approve'],status:'pending'},'old']]){
  const f=fixture(opts);await assert.rejects(createPodcastOwnerService(f.pool).approve(adminActor,'id',revision),{code:'CONFLICT'});assert.ok(!f.events.some(e=>e.startsWith('INSERT INTO podcast_publications')));
 }
 const dir=await mkdtemp(join(tmpdir(),'approve-podcast-'));try {
  const missing=fixture({allowed:false,grants:['podcasts:approve'],status:'pending'});await assert.rejects(createPodcastOwnerService(missing.pool,dir).approve(adminActor,'id','rev'),{code:'MEDIA_UNAVAILABLE'});assert.ok(missing.events.includes('rollback'));assert.ok(!missing.events.some(e=>e.startsWith('INSERT INTO podcast_publications')));
  await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'covers',`${cover}.webp`),Buffer.from('RIFF0000WEBP'));await writeFile(join(dir,'audio',`${audio}.mp3`),'x');
  const wrongSize=fixture({allowed:false,grants:['podcasts:approve'],status:'pending'});await assert.rejects(createPodcastOwnerService(wrongSize.pool,dir).approve(adminActor,'id','rev'),{code:'MEDIA_UNAVAILABLE'});assert.ok(!wrongSize.events.some(e=>e.startsWith('INSERT INTO podcast_publications')));
  await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');
  const f=fixture({allowed:false,grants:['podcasts:approve'],status:'pending'});assert.deepEqual(await createPodcastOwnerService(f.pool,dir).approve(adminActor,'id','rev'),{status:'published',cleanupComplete:true});
  assert.ok(f.events.findIndex(e=>e.startsWith('INSERT INTO podcast_publications'))<f.events.findIndex(e=>e.startsWith('DELETE FROM podcast_working_copies')));assert.ok(f.events.includes('commit'));
  const u=fixture({uncertain:true,status:'pending'});await assert.rejects(createPodcastOwnerService(u.pool,dir).approve(actor,'id','rev'),{code:'UNCERTAIN'});
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('rejection atomically stores targeted notification and deletes only pending revision when public exists',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'reject-podcast-'));const events=[],writes=[];
 const conn={async beginTransaction(){events.push('begin')},async commit(){events.push('commit')},async rollback(){events.push('rollback')},release(){},async execute(sql,args){events.push(sql);writes.push([sql,args]);
  if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];
  if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [[{user_id:'owner'}]];
  if(sql.includes('FROM podcasts p LEFT JOIN'))return [[{id:'id',revisionId:'rev',title:'Title',authorId:'author',status:'pending'}]];
  if(sql.startsWith('SELECT display_name'))return [[{name:'Manager'}]];
  if(sql.startsWith('SELECT revision_id AS revisionId'))return [[{revisionId:'published'}]];
  if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]];
  if(sql.startsWith('SELECT tag_id AS'))return [[{id:'tag'}]];
  if(sql.startsWith('INSERT')||sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql);
 }};const pool={async getConnection(){return conn},async execute(){return [[{id:'shared'}]]}};
 try{const result=await createPodcastOwnerService(pool,dir).reject(actor,'id','rev','reason');assert.deepEqual(result,{cleanupComplete:true});const message=writes.find(([s])=>s.startsWith('INSERT INTO notifications'));assert.match(message[1][3],/Title/);assert.match(message[1][3],/reason/);assert.equal(message[1][2],'Manager');assert.equal(writes.find(([s])=>s.startsWith('INSERT INTO notification_recipients'))[1][1],'author');assert.ok(events.findIndex(s=>s.startsWith('INSERT INTO notifications'))<events.indexOf('commit'));assert.ok(events.some(s=>s.startsWith('DELETE FROM podcast_revisions WHERE id=')));assert.ok(!events.some(s=>s.startsWith('DELETE FROM podcast_publications')));
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('rejection refuses self-review and stale revisions before writing a notification',async()=>{
 for(const [options,who,revision,code] of [[{allowed:true,status:'pending',authorId:'owner'},actor,'rev','FORBIDDEN'],[{allowed:false,grants:['podcasts:approve'],status:'pending'},{userId:'admin',sessionId:'session'},'old','CONFLICT'],[{allowed:false,grants:[],status:'pending'},{userId:'admin',sessionId:'session'},'rev','FORBIDDEN']]){
  const f=fixture(options);await assert.rejects(createPodcastOwnerService(f.pool).reject(who,'id',revision,'reason'),{code});assert.ok(!f.events.some(e=>e.startsWith('INSERT INTO notifications')));assert.ok(f.events.includes('rollback'));
 }
});

test('new podcast rejection removes data and unshared files; notification failure rolls back without deleting files',async()=>{
 for(const fail of [false,true]){
  const dir=await mkdtemp(join(tmpdir(),'reject-new-')),events=[];await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');await writeFile(join(dir,'covers',`${cover}.webp`),'cover');
  const conn={async beginTransaction(){events.push('begin')},async commit(){events.push('commit')},async rollback(){events.push('rollback')},release(){},async execute(sql){events.push(sql);
   if(sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
   if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [[{id:'owner'}]];
   if(sql.includes('FROM podcasts p LEFT JOIN'))return [[{id:'id',revisionId:'rev',title:'New',authorId:'author',status:'pending'}]];
   if(sql.startsWith('SELECT display_name'))return [[{name:'Manager'}]];if(sql.startsWith('SELECT revision_id AS revisionId'))return [[]];
   if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:audio,audioFormat:'mp3',coverKey:cover}]];if(sql.startsWith('SELECT DISTINCT rt.tag_id'))return [[]];
   if(sql.startsWith('INSERT INTO notification_recipients')&&fail)throw Error('database failure');
   if(sql.startsWith('INSERT')||sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql);
  }};const pool={async getConnection(){return conn},async execute(){events.push('reference check');return [[]]}};
  try{const promise=createPodcastOwnerService(pool,dir).reject(actor,'id','rev','reason');if(fail){await assert.rejects(promise);assert.ok(events.includes('rollback'));assert.ok(!events.includes('reference check'));assert.equal((await readFile(join(dir,'audio',`${audio}.mp3`))).toString(),'audio')}else{assert.deepEqual(await promise,{cleanupComplete:true});assert.ok(events.some(s=>s.startsWith('DELETE FROM podcasts WHERE')));assert.ok(events.indexOf('commit')<events.indexOf('reference check'));await assert.rejects(readFile(join(dir,'audio',`${audio}.mp3`)),{code:'ENOENT'});await assert.rejects(readFile(join(dir,'covers',`${cover}.webp`)),{code:'ENOENT'})}}
  finally{await rm(dir,{recursive:true,force:true})}
 }
});


test('an editor cannot approve or reject their own submission to another author’s podcast',async()=>{
 const user={userId:'editor',sessionId:'session'};
 for(const op of ['approve','reject']){const f=fixture({allowed:false,grants:['podcasts:approve'],status:'pending',submitterId:'editor'});const service=createPodcastOwnerService(f.pool);await assert.rejects(op==='approve'?service.approve(user,'id','rev'):service.reject(user,'id','rev','reason'),{code:'FORBIDDEN'});assert.ok(f.events.includes('rollback'));assert.ok(!f.events.some(q=>q.startsWith('INSERT INTO')));}
});

test('approving an edit removes only the superseded revision and reports post-commit cleanup failures',async()=>{
 const {readdir}=await import('node:fs/promises');const oldAudio='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 for(const fail of [false,true]) {
  const dir=await mkdtemp(join(tmpdir(),'approve-edit-')),events=[];let published='old-rev';
  try {
   await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));await writeFile(join(dir,'audio',`${audio}.mp3`),'audio');
   if(fail)await mkdir(join(dir,'audio',`${oldAudio}.mp3`));else await writeFile(join(dir,'audio',`${oldAudio}.mp3`),'old');
   await writeFile(join(dir,'covers',`${cover}.webp`),'RIFF0000WEBP');
   const conn={async beginTransaction(){},async commit(){events.push('commit')},async rollback(){events.push('rollback')},release(){},async execute(sql){events.push(sql);
    if(sql.startsWith('SELECT id,parent_id AS parentId'))return [[]];
    if(sql.startsWith('SELECT user_id AS id'))return [[{id:'owner'}]];if(sql.startsWith('SELECT p.user_id FROM platform_owner'))return [[{id:'owner'}]];
    if(sql.includes('FROM podcasts p LEFT JOIN'))return [[{id:'id',revisionId:'rev',title:'Edit',authorId:'author',status:'pending'}]];
    if(sql.startsWith('SELECT audio_key AS')&&sql.includes('audio_bytes'))return [[{audioKey:audio,audioFormat:'mp3',audioBytes:5,coverKey:cover}]];
    if(sql.startsWith('SELECT revision_id AS revisionId'))return [[{revisionId:published}]];
    if(sql.startsWith('INSERT INTO podcast_publications')){published='rev';return [{affectedRows:1}]}
    if(sql.startsWith('SELECT audio_key AS'))return [[{audioKey:oldAudio,audioFormat:'mp3',coverKey:cover}]];
    if(sql.startsWith('SELECT tag_id AS'))return [[]];
    if(sql.startsWith('DELETE'))return [{affectedRows:1}];throw Error(sql);
   }};const pool={async getConnection(){return conn},async execute(sql,args){events.push('reference check');return [args[0]===cover?[{id:'shared'}]:[]]}};
   assert.deepEqual(await createPodcastOwnerService(pool,dir).approve(actor,'id','rev'),{status:'published',cleanupComplete:!fail});
   assert.ok(events.indexOf('commit')<events.indexOf('reference check'));assert.ok(events.some(s=>s.startsWith('DELETE FROM podcast_revisions WHERE id=?')));
   assert.equal((await readFile(join(dir,'covers',`${cover}.webp`))).toString(),'RIFF0000WEBP');assert.equal((await readdir(join(dir,'deletion-journal'))).length,fail?1:0);
   if(!fail)await assert.rejects(readFile(join(dir,'audio',`${oldAudio}.mp3`)),{code:'ENOENT'});
  } finally {await rm(dir,{recursive:true,force:true})}
 }
});
