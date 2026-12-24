import {AuthApiError} from '@/features/auth/auth-api';
/** Private inbox reads and non-replayed CSRF-protected mutations. */
export async function notificationGet<T>(path=''):Promise<T> {
 const response=await fetch(`/api/v1/notifications${path}`,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw new AuthApiError(response.status,'request');
 return (await response.json() as {data:T}).data;
}
export async function notificationWrite(method:'POST'|'DELETE',path:string,body:unknown):Promise<void> {
 const csrf=await fetch('/api/v1/notifications/csrf',{credentials:'same-origin',cache:'no-store'});if(!csrf.ok)throw new AuthApiError(csrf.status,'csrf');
 const token:unknown=(await csrf.json())?.data?.csrfToken;if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new AuthApiError(0,'csrf');
 const response=await fetch(`/api/v1/notifications${path}`,{method,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(body)});
 if(!response.ok)throw new AuthApiError(response.status,'request');
}
