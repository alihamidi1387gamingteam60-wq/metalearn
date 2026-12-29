/** Stream bounded article multipart uploads to the configured backend without rewrite buffering. */
const MAX_BODY=51*1024*1024+64*1024;
export async function proxyArticleUpload(request:Request,operation:'draft'|'submit') {
 const length=request.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||!Number.isSafeInteger(Number(length))||Number(length)>MAX_BODY))return Response.json({error:{code:'PAYLOAD_TOO_LARGE'}},{status:413,headers:{'Cache-Control':'no-store'}});
 const origin=new URL(process.env.BACKEND_INTERNAL_URL||'http://127.0.0.1:4000');if(!['http:','https:'].includes(origin.protocol)||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw new Error('Invalid backend origin');
 const headers=new Headers();for(const name of ['content-type','content-length','cookie','origin','x-csrf-token']){const value=request.headers.get(name);if(value)headers.set(name,value)}
 try{const response=await fetch(new URL(`/api/v1/admin/articles/${operation}`,origin),{method:'POST',headers,body:request.body,duplex:'half',redirect:'error',cache:'no-store',signal:request.signal} as RequestInit&{duplex:'half'});
  return new Response(response.body,{status:response.status,headers:{'Content-Type':response.headers.get('content-type')||'application/json','Cache-Control':'no-store',...(response.headers.get('x-request-id')?{'X-Request-Id':response.headers.get('x-request-id')!}:{})}});
 }catch{return Response.json({error:{code:'OUTCOME_UNCERTAIN'}},{status:502,headers:{'Cache-Control':'no-store'}})}
}
