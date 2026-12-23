import {MAX_PODCAST_COVER_BYTES} from '../services/podcast-media-storage.js';
import {randomUUID} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {Transform,pipeline} from 'node:stream';
import multer from 'multer';

/** Stream into a per-request private directory, enforcing each field's own limit. */
export function privateUploadStorage(directory:string):multer.StorageEngine {
  return {
    _handleFile(_req,file,callback) {
      const filename=randomUUID(),path=join(directory,filename),limit=file.fieldname==='cover'?MAX_PODCAST_COVER_BYTES:100*1024*1024;
      let size=0;
      const bound=new Transform({transform(chunk:Buffer,_encoding,done){size+=chunk.length;if(size>limit)done(new multer.MulterError('LIMIT_FILE_SIZE',file.fieldname));else done(null,chunk)}});
      const output=createWriteStream(path,{flags:'wx',mode:0o600});
      pipeline(file.stream,bound,output,error=>{
        if(error){void unlink(path).catch(()=>{}).finally(()=>callback(error));return}
        callback(null,{destination:directory,filename,path,size});
      });
    },
    _removeFile(_req,file,callback){void unlink(file.path).catch(error=>{if(error.code!=='ENOENT')throw error}).then(()=>callback(null),callback)}
  };
}
