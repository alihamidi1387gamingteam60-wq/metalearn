import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {mkdir,open,unlink} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const backendRoot=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../../..');
export const DEFAULT_ARTICLE_IMAGE_DIR=join(backendRoot,'uploads','articles','images');
export const MAX_ARTICLE_IMAGE_BYTES=10*1024*1024;
const MAX_PIXELS=20_000_000,MAX_SIDE=8000,OUTPUT_SIDE=1920;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export class InvalidArticleImage extends Error {}
export type ProcessedArticleImage={bytes:Buffer;width:number;height:number;mimeType:'image/webp'};
export type StoredArticleImage={key:string;width:number;height:number;byteSize:number;mimeType:'image/webp'};

/** Decode and re-encode supported still images: never trust file name, extension or request MIME.
 * A shared maximum decoded pixel count prevents decompression bombs and animated input is rejected. */
export async function processArticleImage(input:Buffer):Promise<ProcessedArticleImage> {
  if(!Buffer.isBuffer(input)||input.length===0||input.length>MAX_ARTICLE_IMAGE_BYTES)throw new InvalidArticleImage('Invalid size');
  const format=input.length>=8&&input.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))?'png'
    :input.length>=3&&input[0]===0xff&&input[1]===0xd8&&input[2]===0xff?'jpeg'
    :input.length>=12&&input.toString('ascii',0,4)==='RIFF'&&input.toString('ascii',8,12)==='WEBP'?'webp':null;
  if(!format)throw new InvalidArticleImage('Unsupported image');
  try {
    const image=sharp(input,{limitInputPixels:MAX_PIXELS,animated:true,failOn:'warning'});
    const metadata=await image.metadata();
    if(metadata.format!==format||!metadata.width||!metadata.height||metadata.width>MAX_SIDE||metadata.height>MAX_SIDE||metadata.width*metadata.height>MAX_PIXELS||(metadata.pages??1)!==1)throw new InvalidArticleImage('Invalid dimensions or animation');
    const {data,info}=await image.rotate().resize(OUTPUT_SIDE,OUTPUT_SIDE,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer({resolveWithObject:true});
    if(!data.length||data.length>MAX_ARTICLE_IMAGE_BYTES||!info.width||!info.height)throw new InvalidArticleImage('Invalid output');
    return {bytes:data,width:info.width,height:info.height,mimeType:'image/webp'};
  }catch(error){if(error instanceof InvalidArticleImage)throw error;throw new InvalidArticleImage('Image decode failed',{cause:error})}
}

/** Private immutable files keyed only by server-generated UUIDs. This module does not authorize
 * access: callers must resolve keys from a scoped database record, never accept a user-supplied key.
 * A transaction committing unknown outcome MUST retain the file for later reconciliation. */
export function createArticleImageStorage(directory=DEFAULT_ARTICLE_IMAGE_DIR) {
  const pathFor=(key:string)=>{if(!uuid.test(key))throw new InvalidArticleImage('Invalid storage key');return join(directory,`${key}.webp`)};
  return {
    async save(input:Buffer):Promise<StoredArticleImage> {
      const image=await processArticleImage(input),key=randomUUID(),path=pathFor(key);let created=false;
      try{
        await mkdir(directory,{recursive:true,mode:0o700});
        const file=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);created=true;
        try{await file.writeFile(image.bytes);await file.sync()}finally{await file.close()}
        return {key,width:image.width,height:image.height,byteSize:image.bytes.length,mimeType:image.mimeType};
      }catch(error){if(created)await unlink(path).catch(()=>{});throw error}
    },
    async read(key:string):Promise<Buffer|null> {
      const path=pathFor(key);let file;
      try{file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW)}catch(error){if(['ENOENT','ELOOP'].includes((error as NodeJS.ErrnoException).code??''))return null;throw error}
      try{
        const stat=await file.stat();if(!stat.isFile()||stat.size<1||stat.size>MAX_ARTICLE_IMAGE_BYTES)return null;
        const bytes=Buffer.allocUnsafe(stat.size);let offset=0;
        while(offset<bytes.length){const {bytesRead}=await file.read(bytes,offset,bytes.length-offset,null);if(!bytesRead)return null;offset+=bytesRead}
        const probe=Buffer.allocUnsafe(1);const extra=await file.read(probe,0,1,null);
        return extra.bytesRead===0?bytes:null;
      }finally{await file.close()}
    },
    /** Only call after a confirmed rollback or after a database-backed deletion decision.
     * Do not delete after an uncertain commit or based solely on a client request. */
    async discard(key:string):Promise<void> {
      const path=pathFor(key);try{await unlink(path)}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    }
  };
}
