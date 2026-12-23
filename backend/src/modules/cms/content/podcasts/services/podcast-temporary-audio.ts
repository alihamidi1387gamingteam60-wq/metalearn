import {randomUUID} from 'node:crypto';
import {copyFile,mkdir,readFile,readdir,rename,rm,stat,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {validatePodcastAudio} from './podcast-audio-validation.js';

type Actor={userId:string;sessionId:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const lifetime=24*60*60*1000;
/** Private temporary bytes; publication is always a separate, authorized operation. */
export function createTemporaryAudioStore(base:string) {
  const root=join(base,'temporary-audio');
  async function clean() {
    await mkdir(root,{recursive:true,mode:0o700});
    for(const entry of await readdir(root,{withFileTypes:true})) {
      if(!entry.isDirectory()||!/^(?:ready|building|claimed)-[0-9a-f-]+$/.test(entry.name))continue;
      const path=join(root,entry.name);try {if(Date.now()-(await stat(path)).mtimeMs>(entry.name.startsWith('ready-')?lifetime:2*lifetime))await rm(path,{recursive:true,force:true})}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    }
  }
  async function inspect(actor:Actor,id:string) {
    if(!uuid.test(id))return null;
    const dir=join(root,`ready-${id}`);
    try {const info=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8')) as {userId:string;sessionId:string;expires:number;format:string};
      if(info.userId!==actor.userId||info.sessionId!==actor.sessionId||info.expires<=Date.now()||!['mp3','m4a'].includes(info.format))return null;
      return {dir,path:join(dir,'audio'),format:info.format as 'mp3'|'m4a'};
    }catch(error){if(['ENOENT','ENOTDIR'].includes((error as NodeJS.ErrnoException).code??''))return null;throw error}
  }
  return {
    async stage(actor:Actor,path:string) {
      await clean();const format=await validatePodcastAudio(path),id=randomUUID(),dir=join(root,`building-${id}`),ready=join(root,`ready-${id}`);
      await mkdir(dir,{mode:0o700});try {await copyFile(path,join(dir,'audio')); await writeFile(join(dir,'manifest.json'),JSON.stringify({...actor,expires:Date.now()+lifetime,format}),{mode:0o600,flag:'wx'});await rename(dir,ready);return {id,format}}
      catch(error){await rm(dir,{recursive:true,force:true}).catch(()=>{});throw error}
    },inspect,
    async remove(actor:Actor,id:string){const found=await inspect(actor,id);if(found)await rm(found.dir,{recursive:true,force:true});},
    async claim(actor:Actor,id:string) {
      const found=await inspect(actor,id);if(!found)return null;const dir=join(root,`claimed-${id}`);
      try{await rename(found.dir,dir);return {path:join(dir,'audio'),dispose:()=>rm(dir,{recursive:true,force:true})}}catch(error){if(['ENOENT','EEXIST','ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code??''))return null;throw error}
    },clean
  };
}
