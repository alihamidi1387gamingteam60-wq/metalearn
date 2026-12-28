import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,stat,readdir,rm,open,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {createPodcastMediaStorage,DEFAULT_PODCAST_MEDIA_DIR,MAX_PODCAST_AUDIO_BYTES,InvalidPodcastMedia} from '../dist/modules/cms/content/podcasts/services/podcast-media-storage.js';

const image=()=>sharp({create:{width:10,height:12,channels:3,background:'#1188aa'}}).png().toBuffer();
test('media storage creates private UUID-keyed files and strips cover metadata',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-storage-'));
  try {
    const source=join(root,'input');const bytes=Buffer.from('already validated audio bytes');await writeFile(source,bytes);
    const directory=join(root,'private');const storage=createPodcastMediaStorage(directory);const result=await storage.stageValidatedMedia(source,'mp3',await image());
    assert.match(result.audioKey,/^[0-9a-f-]{36}$/);assert.match(result.coverKey,/^[0-9a-f-]{36}$/);assert.notEqual(result.audioKey,result.coverKey);assert.equal(result.audioBytes,bytes.length);
    const audio=join(directory,'audio',`${result.audioKey}.mp3`),cover=join(directory,'covers',`${result.coverKey}.webp`);
    assert.deepEqual(await readFile(audio),bytes);assert.equal((await sharp(await readFile(cover)).metadata()).format,'webp');
    assert.equal((await stat(audio)).mode&0o777,0o600);assert.equal((await stat(cover)).mode&0o777,0o600);assert.equal((await stat(join(directory,'audio'))).mode&0o777,0o700);
    assert.equal(DEFAULT_PODCAST_MEDIA_DIR,resolve(dirname(fileURLToPath(import.meta.url)),'../uploads/podcasts'));
  } finally {await rm(root,{recursive:true,force:true})}
});
test('media storage rejects malformed cover, symlink, empty and oversized source without leaving files',async()=>{
  const root=await mkdtemp(join(tmpdir(),'podcast-storage-'));
  try {
    const dir=join(root,'private'),source=join(root,'input');await writeFile(source,'audio');const storage=createPodcastMediaStorage(dir);
    await assert.rejects(storage.stageValidatedMedia(source,'mp3',Buffer.from('<svg/>')));
    const link=join(root,'link');await symlink(source,link);await assert.rejects(storage.stageValidatedMedia(link,'mp3',await image()));
    await writeFile(source,'');await assert.rejects(storage.stageValidatedMedia(source,'mp3',await image()),InvalidPodcastMedia);
    const h=await open(source,'w');try{await h.truncate(MAX_PODCAST_AUDIO_BYTES+1)}finally{await h.close()}
    await assert.rejects(storage.stageValidatedMedia(source,'m4a',await image()),InvalidPodcastMedia);
    assert.deepEqual((await readdir(root)).sort(),['input','link']);
  } finally {await rm(root,{recursive:true,force:true})}
});

test('podcast covers accept valid images over the avatar limit and reject more than 10 MiB',async()=>{
  const {randomBytes}=await import('node:crypto');
  const {processAvatar,InvalidPhotoError}=await import('../dist/modules/auth/services/avatar-photo.js');
  const root=await mkdtemp(join(tmpdir(),'podcast-cover-limit-'));
  try {
    const image=await sharp(randomBytes(1200*1200*3),{raw:{width:1200,height:1200,channels:3}}).png().toBuffer();
    assert.ok(image.length>3*1024*1024 && image.length<10*1024*1024);
    await assert.rejects(processAvatar(image),InvalidPhotoError);
    const source=join(root,'audio');await writeFile(source,'audio');const storage=createPodcastMediaStorage(join(root,'private'));
    const media=await storage.stageValidatedMedia(source,'mp3',image);assert.ok(media.coverKey);
    await assert.rejects(storage.stageValidatedMedia(source,'mp3',Buffer.alloc(10*1024*1024+1)),InvalidPhotoError);
  } finally {await rm(root,{recursive:true,force:true})}
});

test('audio and cover replacements can be stored and discarded independently',async()=>{
 const root=await mkdtemp(join(tmpdir(),'podcast-replace-'));try {
  const source=join(root,'input');await writeFile(source,'validated audio');const dir=join(root,'media'),storage=createPodcastMediaStorage(dir);
  const audio=await storage.stageAudio(source,'mp3'),cover=await storage.stageCover(await image());
  const a=join(dir,'audio',`${audio.audioKey}.mp3`),c=join(dir,'covers',`${cover}.webp`);
  assert.equal((await readFile(a)).toString(),'validated audio');assert.equal((await sharp(await readFile(c)).metadata()).format,'webp');
  await assert.rejects(storage.discard({...audio,coverKey:'../invalid'}),InvalidPodcastMedia);assert.equal((await readFile(a)).toString(),'validated audio');
  await storage.discardCover(cover);await assert.rejects(readFile(c),{code:'ENOENT'});assert.equal((await readFile(a)).toString(),'validated audio');
  await storage.discardAudio(audio);await assert.rejects(readFile(a),{code:'ENOENT'});
  await assert.rejects(storage.discardCover('../escape'),InvalidPodcastMedia);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('new and replaced podcast covers keep their entire aspect ratio without affecting avatar cropping',async()=>{
 const {processAvatar,processImage}=await import('../dist/modules/auth/services/avatar-photo.js');const root=await mkdtemp(join(tmpdir(),'podcast-cover-ratio-'));
 try{const input=await sharp({create:{width:900,height:300,channels:3,background:'#1188aa'}}).png().toBuffer();const storage=createPodcastMediaStorage(join(root,'media'));const source=join(root,'audio');await writeFile(source,'audio');const stored=await storage.stageValidatedMedia(source,'mp3',input),replacement=await storage.stageCover(input);
  for(const key of [stored.coverKey,replacement]){const metadata=await sharp(join(root,'media','covers',`${key}.webp`)).metadata();assert.equal(metadata.width,512);assert.equal(metadata.height,171);assert.equal(metadata.format,'webp')}
  const avatar=await sharp(await processAvatar(input)).metadata(),defaultCrop=await sharp(await processImage(input,3*1024*1024,'cover')).metadata();assert.deepEqual([avatar.width,avatar.height],[defaultCrop.width,defaultCrop.height]);assert.ok(avatar.width/avatar.height<3);
 }finally{await rm(root,{recursive:true,force:true})}
});
