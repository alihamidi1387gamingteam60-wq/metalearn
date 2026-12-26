/** Stream the large multipart body directly to the fixed backend origin without buffering it in Next's rewrite proxy. */
export const runtime='nodejs';
export const dynamic='force-dynamic';
const MAX_BODY=100*1024*1024+10*1024*1024+128*1024+16384;
export async function POST(request:Request) {
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||!Number.isSafeInteger(Number(length))||Number(length)>MAX_BODY))return Response.json({error:{code:'PAYLOAD_TOO_LARGE',message:'Invalid upload.'}},{status:413,headers:{'Cache-Control':'no-store'}});
  const origin=new URL(process.env.BACKEND_INTERNAL_URL||'http://127.0.0.1:4000');
  if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error('Invalid backend origin');
  const headers=new Headers();
  for(const name of ['content-type','content-length','cookie','origin','x-csrf-token']) {const value=request.headers.get(name);if(value)headers.set(name,value)}
  try {
    const response=await fetch(new URL('/api/v1/admin/podcasts/submit',origin),{method:'POST',headers,body:request.body,duplex:'half',redirect:'error',cache:'no-store',signal:request.signal} as RequestInit & {duplex:'half'});
    return new Response(response.body,{status:response.status,headers:{'Content-Type':response.headers.get('content-type')||'application/json','Cache-Control':'no-store',...(response.headers.get('x-request-id')?{'X-Request-Id':response.headers.get('x-request-id')!}:{})}});
  } catch {return Response.json({error:{code:'UPLOAD_UNAVAILABLE',message:'Upload unavailable.'}},{status:502,headers:{'Cache-Control':'no-store'}})}
}
