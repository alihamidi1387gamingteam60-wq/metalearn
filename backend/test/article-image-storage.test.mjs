import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,symlink,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import sharp from 'sharp';
import {InvalidArticleImage,MAX_ARTICLE_IMAGE_BYTES,createArticleImageStorage,processArticleImage} from '../dist/modules/cms/content/articles/services/article-image-storage.js';

async function image(format='png',width=60,height=40){return sharp({create:{width,height,channels:3,background:'#abc'}}).toFormat(format).toBuffer()}
test('article image processing checks bytes, strips metadata, bounds dimensions and normalizes output',async()=>{
 for(const format of ['png','jpeg','webp']){
  const original=await sharp({create:{width:80,height:40,channels:3,background:'#abc'}}).toFormat(format).withMetadata({orientation:6}).toBuffer();
  const result=await processArticleImage(original);const info=await sharp(result.bytes).metadata();
  assert.equal(info.format,'webp');assert.equal(info.orientation,undefined);assert.equal(result.width,40);assert.equal(result.height,80);assert.equal(result.mimeType,'image/webp');
 }
 const large=await processArticleImage(await image('png',3000,1000));assert.equal(large.width,1920);assert.equal(large.height,640);
 for(const bad of [Buffer.alloc(0),Buffer.alloc(MAX_ARTICLE_IMAGE_BYTES+1),Buffer.from('<svg onload="evil()"/>'),Buffer.from('RIFFaaaaWEBPbroken')])await assert.rejects(processArticleImage(bad),InvalidArticleImage);
 const oversized=await image('png',8001,1);await assert.rejects(processArticleImage(oversized),InvalidArticleImage);
 const pixels=Buffer.alloc(8*8*3);pixels.fill(40,0,8*4*3);pixels.fill(200,8*4*3);
 const animated=await sharp(pixels,{raw:{width:8,height:8,channels:3,pageHeight:4}}).webp({loop:0,delay:[100,100]}).toBuffer();
 assert.equal((await sharp(animated,{animated:true}).metadata()).pages,2);await assert.rejects(processArticleImage(animated),InvalidArticleImage);
});

test('private image storage generates keys, safely reads and deletes without accepting paths',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-image-test-'));const storage=createArticleImageStorage(dir);
 try{
  const result=await storage.save(await image());assert.match(result.key,/^[a-f0-9-]{36}$/);assert.equal(result.width,60);assert.equal(result.height,40);assert.ok(result.byteSize>0);
  const bytes=await storage.read(result.key);assert.equal(bytes.length,result.byteSize);assert.equal((await sharp(bytes).metadata()).format,'webp');
  if(process.platform!=='win32')assert.equal((await stat(join(dir,`${result.key}.webp`))).mode&0o777,0o600);
  for(const invalid of ['../other','not-a-uuid','00000000-0000-4000-8000-000000000000.webp']){await assert.rejects(storage.read(invalid),InvalidArticleImage);await assert.rejects(storage.discard(invalid),InvalidArticleImage)}
  await storage.discard(result.key);assert.equal(await storage.read(result.key),null);await storage.discard(result.key);
  if(process.platform!=='win32'){
   const target=join(dir,'private.txt'),key='00000000-0000-4000-8000-000000000001';await writeFile(target,'unchanged');await symlink(target,join(dir,`${key}.webp`));
   assert.equal(await storage.read(key),null);await storage.discard(key);assert.equal(await readFile(target,'utf8'),'unchanged');
  }
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('storage does not create files for invalid images and missing files are safe',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'article-image-test-'));try{
  const storage=createArticleImageStorage(dir);await assert.rejects(storage.save(Buffer.from('bad')),InvalidArticleImage);
  assert.equal(await storage.read('00000000-0000-4000-8000-000000000001'),null);
 }finally{await rm(dir,{recursive:true,force:true})}
});
