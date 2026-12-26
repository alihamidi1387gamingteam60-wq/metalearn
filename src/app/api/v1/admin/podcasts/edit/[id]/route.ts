/** Proxy edit multipart without Next's rewrite buffering limit. */
export const runtime='nodejs';
export const dynamic='force-dynamic';
// 10 MiB cover plus bounded metadata and multipart framing.
const MAX_BODY=10*1024*1024+128*1024+16384;
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return new Response(null,{status:400});
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||!Number.isSafeInteger(Number(length))||Number(length)>MAX_BODY))return new Response(null,{status:413});
  const origin=new URL(process.env.BACKEND_INTERNAL_URL||'http://127.0.0.1:4000');
  if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error('Invalid backend origin');
  const headers=new Headers();for(const name of ['content-type','content-length','cookie','origin','x-csrf-token']){const value=request.headers.get(name);if(value)headers.set(name,value)}
  try{const response=await fetch(new URL(`/api/v1/admin/podcasts/edit/${id}`,origin),{method:'POST',headers,body:request.body,duplex:'half',redirect:'error',cache:'no-store',signal:request.signal} as RequestInit&{duplex:'half'});return new Response(response.body,{status:response.status,headers:{'Content-Type':response.headers.get('content-type')||'application/json','Cache-Control':'no-store',...(response.headers.get('x-request-id')?{'X-Request-Id':response.headers.get('x-request-id')!}:{}),...(response.headers.get('retry-after')?{'Retry-After':response.headers.get('retry-after')!}:{})}})}catch{return Response.json({error:{code:'UPLOAD_UNAVAILABLE'}},{status:502,headers:{'Cache-Control':'no-store'}})}
}
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return new Response(null,{status:400});
  const origin=new URL(process.env.BACKEND_INTERNAL_URL||'http://127.0.0.1:4000');
  if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error('Invalid backend origin');
  const headers=new Headers();const cookie=request.headers.get('cookie');if(cookie)headers.set('cookie',cookie);
  try{const response=await fetch(new URL(`/api/v1/admin/podcasts/edit/${id}`,origin),{headers,redirect:'error',cache:'no-store',signal:request.signal});return new Response(response.body,{status:response.status,headers:{'Content-Type':response.headers.get('content-type')||'application/json','Cache-Control':'no-store',...(response.headers.get('x-request-id')?{'X-Request-Id':response.headers.get('x-request-id')!}:{})}})}catch{return Response.json({error:{code:'UNAVAILABLE'}},{status:502,headers:{'Cache-Control':'no-store'}})}
}
