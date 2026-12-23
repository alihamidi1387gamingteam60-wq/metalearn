/** Privileged uploads are never automatically retried: a disconnected response may have committed. */
export async function uploadPodcast(data:{audio:File;cover:File;title:string;description:string;tags:string[];related:string[];confirmation:string},onProgress:(value:number|null)=>void,onUploaded:()=>void):Promise<{status:'published'|'pending'}> {
  const csrf=await fetch('/api/v1/admin/csrf',{credentials:'same-origin',cache:'no-store'});
  if(!csrf.ok)throw new Error('CSRF unavailable');
  const token:unknown=(await csrf.json())?.data?.csrfToken;
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error('Invalid CSRF');
  const form=new FormData();form.append('metadata',JSON.stringify({title:data.title,description:data.description,tags:data.tags,related:data.related,confirmation:data.confirmation}));form.append('audio',data.audio);form.append('cover',data.cover);
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest();request.open('POST','/api/v1/admin/podcasts/submit');request.withCredentials=true;request.setRequestHeader('X-CSRF-Token',token);request.responseType='json';
    request.upload.onprogress=event=>onProgress(event.lengthComputable&&event.total>0?Math.min(100,Math.floor(event.loaded/event.total*100)):null);
    request.upload.onload=()=>{onProgress(100);onUploaded()};
    request.onerror=()=>reject(new Error('Network error'));request.onabort=()=>reject(new Error('Upload interrupted'));request.ontimeout=()=>reject(new Error('Upload timeout'));
    request.onload=()=>{const status=request.response?.data?.status;if(request.status===201&&(status==='published'||status==='pending'))resolve({status});else reject(new Error('Upload rejected'))};
    request.send(form);
  });
}
