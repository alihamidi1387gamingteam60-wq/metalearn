import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditPodcastAudio} from '../dist/modules/cms/content/podcasts/services/podcast-media-audit.js';
const key=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const row=(n,options={})=>({podcastId:`podcast-${n}`,revisionId:`revision-${n}`,title:`Podcast ${n}`,audioKey:key(n),audioFormat:'mp3',audioBytes:4,isPublished:1,isPending:0,...options});
test('read-only audit reconciles active revisions, shared references and all historical file references',async()=>{
 const root=await mkdtemp(join(tmpdir(),'podcast-audit-'));try{
  const dir=join(root,'audio');await mkdir(dir);await writeFile(join(dir,`${key(1)}.mp3`),'data');await writeFile(join(dir,`${key(3)}.mp3`),'x');await writeFile(join(dir,`${key(4)}.mp3`),'');await writeFile(join(dir,`${key(5)}.mp3`),'past');await writeFile(join(dir,`${key(6)}.mp3`),'orphan');await writeFile(join(dir,'other.txt'),'leave');
  const rows=[row(1),row(2,{isPublished:0,isPending:1}),row(3),row(4),row(7,{audioKey:key(1)}),row(8,{audioKey:null}),row(5,{isPublished:0,isPending:0})];let calls=0;
  const pool={async query(sql){calls++;assert.match(sql,/^SELECT /);assert.match(sql,/LEFT JOIN podcast_publications/);assert.match(sql,/LEFT JOIN podcast_working_copies/);return [rows]}};
  const before=(await readdir(dir)).sort(),report=await auditPodcastAudio(pool,root);
  assert.equal(calls,1);assert.equal(report.publishedRevisions,5);assert.equal(report.pendingRevisions,1);assert.equal(report.activeRevisions,6);assert.equal(report.uniqueActiveFiles,4);assert.equal(report.sharedActiveReferences,1);
  assert.deepEqual(report.statusCounts,{ok:2,missing:1,'invalid-metadata':1,'not-a-file':0,empty:1,'size-mismatch':1,unreadable:0});
  assert.equal(report.unreferencedFileNames,1);assert.equal(report.otherDirectoryEntries,1);assert.deepEqual((await readdir(dir)).sort(),before);assert.equal((await readFile(join(dir,`${key(5)}.mp3`))).toString(),'past');
 }finally{await rm(root,{recursive:true,force:true})}
});
test('audit identifies missing directory and rejects symlinks or unexpected metadata without following paths',async()=>{
 const root=await mkdtemp(join(tmpdir(),'podcast-audit-'));try{
  const pool={async query(){return [[row(1),row(2,{audioKey:'../outside'})]]}};
  let report=await auditPodcastAudio(pool,root);assert.equal(report.directoryExists,false);assert.equal(report.statusCounts.missing,1);assert.equal(report.statusCounts['invalid-metadata'],1);
  await mkdir(join(root,'audio'));await writeFile(join(root,'outside'),'data');await symlink(join(root,'outside'),join(root,'audio',`${key(1)}.mp3`));report=await auditPodcastAudio(pool,root);assert.equal(report.statusCounts['not-a-file'],1);assert.equal((await readFile(join(root,'outside'))).toString(),'data');
 }finally{await rm(root,{recursive:true,force:true})}
});
