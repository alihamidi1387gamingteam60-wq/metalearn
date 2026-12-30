let cachedCsrf:string|null=null;
async function csrfToken():Promise<string> {
  let response:Response;try{response=await fetch('/api/v1/admin/csrf',{credentials:'same-origin',cache:'no-store'})}catch{throw new Error('CSRF_UNAVAILABLE')}
  if(!response.ok)throw new Error('CSRF_UNAVAILABLE');const body=await response.json().catch(()=>null);const token:unknown=body?.data?.csrfToken;
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error('CSRF_UNAVAILABLE');cachedCsrf=token;return token;
}
export async function stagePodcastAudio(audio:File,signal:AbortSignal,onProgress:(value:number|null)=>void,onUploaded:()=>void):Promise<string> {
  const token=await csrfToken();if(signal.aborted)throw new Error('Interrupted');const form=new FormData();form.append('audio',audio);
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest(),abort=()=>request.abort();signal.addEventListener('abort',abort,{once:true});
    request.open('POST','/api/v1/admin/podcasts/audio/stage');request.withCredentials=true;request.setRequestHeader('X-CSRF-Token',token);request.responseType='json';
    request.upload.onprogress=e=>onProgress(e.lengthComputable&&e.total>0?Math.min(100,Math.floor(e.loaded/e.total*100)):null);request.upload.onload=()=>{onProgress(100);onUploaded()};
    request.onerror=request.onabort=request.ontimeout=()=>{signal.removeEventListener('abort',abort);reject(new Error('Upload interrupted'))};
    request.onload=()=>{signal.removeEventListener('abort',abort);const id=request.response?.data?.id;if(request.status===201&&typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id))resolve(id);else {const code=request.response?.error?.code;reject(new Error(code==='INVALID_AUDIO'?'INVALID_AUDIO':request.status===413?'AUDIO_TOO_LARGE':request.status===401||request.status===403?'ACCESS_DENIED':request.status===429?'RATE_LIMITED':request.status===503&&code==='BUSY'?'BUSY':'UPLOAD_FAILED'))}};request.send(form);
  });
}
export async function discardPodcastAudio(id:string) {const token=cachedCsrf??await csrfToken();const response=await fetch(`/api/v1/admin/podcasts/audio/stage/${encodeURIComponent(id)}`,{method:'DELETE',credentials:'same-origin',headers:{'X-CSRF-Token':token},keepalive:true});if(!response.ok)throw new Error('DISCARD_FAILED')}
/** Do not automatically retry final submissions: a disconnected response may have committed. */
export async function uploadPodcast(data:{stagedAudio:string;cover:File;title:string;description:string;tags:string[];related:string[];confirmation:string}):Promise<{status:'published'|'pending'}> {
  const token=await csrfToken(),form=new FormData();form.append('metadata',JSON.stringify({title:data.title,description:data.description,tags:data.tags,related:data.related,confirmation:data.confirmation}));form.append('stagedAudio',data.stagedAudio);form.append('cover',data.cover);
  const response=await fetch('/api/v1/admin/podcasts/submit',{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':token},body:form});const body=await response.json().catch(()=>null);if((response.status===503&&body?.error?.code==='BUSY')||(response.status===429&&body?.error?.code==='RATE_LIMITED'))throw new EditRateLimitError(null,body.error.code);const status=body?.data?.status;
  if(response.status!==201||(status!=='published'&&status!=='pending'))throw new Error('Submission rejected or uncertain');return {status};
}

export class EditRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds:number|null,code:'RATE_LIMITED'|'BUSY'='RATE_LIMITED'){super(code);this.name='EditRateLimitError'}
}

export async function editPodcast(data:{id:string;revisionId:string;stagedAudio:string|null;cover:File|null;title:string;description:string;tags:string[];related:string[];confirmation:string;review?:boolean}):Promise<{status:'published'|'pending';cleanupComplete:boolean}> {
  const token=await csrfToken(),form=new FormData();form.append('metadata',JSON.stringify({title:data.title,description:data.description,tags:data.tags,related:data.related,confirmation:data.confirmation}));form.append('expectedRevision',data.revisionId);
  if(data.stagedAudio)form.append('stagedAudio',data.stagedAudio);if(data.cover)form.append('cover',data.cover);
  const response=await fetch(`/api/v1/admin/podcasts/${data.review?`review/${encodeURIComponent(data.id)}/edit`:`edit/${encodeURIComponent(data.id)}`}`,{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':token},body:form});
  const body=await response.json().catch(()=>null);if(!response.ok){if(response.status===503&&body?.error?.code==='BUSY')throw new EditRateLimitError(null,'BUSY');if(response.status===429&&body?.error?.code==='RATE_LIMITED'){const header=response.headers.get('retry-after');const seconds=header&&/^\d+$/.test(header)?Number(header):NaN;throw new EditRateLimitError(Number.isSafeInteger(seconds)&&seconds>0&&seconds<=600?seconds:null)}const fallback:Record<number,string>={400:'INVALID_UPLOAD',401:'FORBIDDEN',403:'FORBIDDEN',404:'NOT_FOUND',413:'PAYLOAD_TOO_LARGE',429:'RATE_LIMITED'};throw new Error(response.status===401||response.status===403?'FORBIDDEN':body?.error?.code||fallback[response.status]||'EDIT_UNCERTAIN')}
  if(!['published','pending'].includes(body?.data?.status)||typeof body?.data?.cleanupComplete!=='boolean')throw new Error('EDIT_UNCERTAIN');return body.data;
}
