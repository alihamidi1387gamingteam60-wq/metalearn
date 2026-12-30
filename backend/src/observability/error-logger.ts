import {existsSync,writeSync} from 'node:fs';
import {dirname,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import type {Request,Response,RequestHandler} from 'express';

export type LogSink=(line:string)=>void;
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sourceRoots=[resolve(root,'dist')+sep,resolve(root,'src')+sep];
const safeCodes=new Set(['ER_NO_SUCH_TABLE','ER_BAD_DB_ERROR','ER_ACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR','ER_BAD_FIELD_ERROR','ER_NO_REFERENCED_ROW_2','ER_ROW_IS_REFERENCED_2','ER_DUP_ENTRY','ER_DATA_TOO_LONG','ER_BAD_NULL_ERROR','ER_NO_DEFAULT_FOR_FIELD','ER_WARN_DATA_OUT_OF_RANGE','ER_TRUNCATED_WRONG_VALUE_FOR_FIELD','ER_TRUNCATED_WRONG_VALUE','ER_LOCK_DEADLOCK','ER_LOCK_WAIT_TIMEOUT','ECONNREFUSED','ECONNRESET','EPIPE','ENOTFOUND','ETIMEDOUT','EACCES','ENOENT','ENOSPC','EMFILE','ELOOP','ERR_STREAM_PREMATURE_CLOSE','LIMIT_FILE_SIZE','LIMIT_FIELD_VALUE','LIMIT_PART_COUNT','LIMIT_FILE_COUNT','LIMIT_FIELD_COUNT','LIMIT_UNEXPECTED_FILE','UNCERTAIN']);
const safeResponseCodes=new Set(['BAD_REQUEST','PAYLOAD_TOO_LARGE','INTERNAL_ERROR','NOT_FOUND','FORBIDDEN','UNAUTHORIZED','RATE_LIMITED','BUSY','INVALID_UPLOAD','INVALID_AUDIO','AUDIO_TOO_LARGE','MEDIA_UNAVAILABLE','DELIVERY_UNAVAILABLE','DEMO_UNAVAILABLE','CONFLICT','UNCERTAIN','RELATED_UNAVAILABLE','CONFIRMATION','INVALID_CODE','ACCOUNT_SUSPENDED','RECENT_AUTH_REQUIRED']);
const safeNames=new Set(['Error','TypeError','RangeError','SyntaxError','ReferenceError','AggregateError','AbortError','PodcastCommitUncertain','PodcastEditError','PodcastCreateError','OwnerPodcastError','InvalidPodcastAudio','InvalidPodcastMedia','MulterError']);
// Only known route words are emitted; arbitrary path segments, query strings, headers and bodies never enter a log.
const pathWords=new Set('api v1 admin auth access me staff catalog candidates notifications podcasts latest detail edit upload submit audio cover stage review queue mine users admins csrf health profile sessions wallet google callback complete registration login logout password recovery email phone verify reset photo public roles permissions audit approve reject delete count list related'.split(' '));
function safePath(req:Request) {
 const path=(req.originalUrl||'').split('?',1)[0];
 if(path.length>2048)return '[path-too-long]';
 return '/'+path.split('/').filter(Boolean).slice(0,20).map(part=>pathWords.has(part)?part:':value').join('/');
}
function stackFrames(stack:unknown) {
 if(typeof stack!=='string')return [];
 const result:{file:string;line:number;column:number}[]=[];
 for(const line of stack.split('\n').slice(1,80)) {
  const match=line.match(/(?:\(|\s)(file:\/\/[^\s()]+|\/[^\s()]+):(\d{1,7}):(\d{1,7})\)?$/);if(!match)continue;
  try {const path=match[1].startsWith('file:')?fileURLToPath(match[1]):resolve(match[1]);
   if(!sourceRoots.some(dir=>path.startsWith(dir))||!/\.(?:[cm]?js|ts)$/.test(path)||!existsSync(path))continue;
   result.push({file:relative(root,path).split(sep).join('/'),line:Number(match[2]),column:Number(match[3])});if(result.length===12)break;
  }catch{/* Invalid or untrusted stack frame. */}
 }
 return result;
}
/** Never serialize error.message, SQL, arbitrary properties, raw stack, or non-Error thrown values. */
export function describeError(error:unknown) {
 try {
  const chain:{type:string;code?:string;frames:{file:string;line:number;column:number}[]}[]=[],seen=new Set<unknown>();let current=error;
  for(let i=0;i<4&&current instanceof Error&&!seen.has(current);i++){
   seen.add(current);const name=current.constructor?.name;const code=(current as NodeJS.ErrnoException).code;
   chain.push({type:safeNames.has(name)?name:'Error',...(typeof code==='string'&&safeCodes.has(code)?{code}:{}),frames:stackFrames(current.stack)});current=current.cause;
  }
  return chain.length?chain:[{type:'NonErrorThrown',frames:[]}];
 }catch{return [{type:'UninspectableError',frames:[]}]}
}
let stderrGuardInstalled=false;
const stderrSink:LogSink=(line)=>{
 // A closed/broken collector must not turn a handled HTTP error into a process crash.
 if(!stderrGuardInstalled){stderrGuardInstalled=true;process.stderr.on('error',()=>{})}
 process.stderr.write(line);
};
export function createErrorLogger(sink:LogSink=stderrSink) {
 function write(record:object){try{sink(JSON.stringify(record)+'\n')}catch{/* Logging failure must not change request behavior. */}}
 return {
  http(req:Request,res:Response,event:'http.exception'|'http.response_error'|'http.handled_exception',error?:unknown,extra?:{operation?:string;durationMs?:number;responseCode?:string}) {
   const method=/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(req.method)?req.method:'OTHER';
   write({timestamp:new Date().toISOString(),level:res.statusCode>=500||event!=='http.response_error'?'error':'warn',event,requestId:String(res.getHeader('X-Request-Id')??''),method,path:safePath(req),status:res.statusCode,...(extra?.operation?{operation:extra.operation}:{}),...(extra?.responseCode?{responseCode:extra.responseCode}:{}),...(extra?.durationMs!==undefined?{durationMs:extra.durationMs}:{}),...(error!==undefined?{error:describeError(error)}:{})});
  },
  background(operation:'google_pending_cleanup'|'pending_contacts_cleanup'|'article_media_cleanup',error:unknown){write({timestamp:new Date().toISOString(),level:'error',event:'background.exception',operation,error:describeError(error)})}
 };
}
export type ErrorLogger=ReturnType<typeof createErrorLogger>;
export const errorLogger=createErrorLogger();
export function requestDiagnostics(logger:ErrorLogger):RequestHandler {
 return (req,res,next)=>{const start=process.hrtime.bigint();res.locals.errorLogger=logger;let responseCode:string|undefined;
 const json=res.json;res.json=function(body:unknown){try{const code=(body as {error?:{code?:unknown}}|null)?.error?.code;if(typeof code==='string'&&safeResponseCodes.has(code))responseCode=code}catch{/* Uninspectable responses do not affect logging or the response. */}return json.call(this,body)};
 res.once('finish',()=>{
  if(res.statusCode>=400&&!res.locals.errorLogged)logger.http(req,res,'http.response_error',undefined,{durationMs:Number((process.hrtime.bigint()-start)/1000000n),responseCode});
 });next()};
}
/** For errors intentionally converted to redirects or handled after headers were sent. */
export function reportHandledException(req:Request,res:Response,error:unknown,operation:'google_callback'|'public_media_stream'|'podcast_commit_uncertain') {
 const logger=(res.locals.errorLogger as ErrorLogger|undefined)??errorLogger;res.locals.errorLogged=true;logger.http(req,res,'http.handled_exception',error,{operation});
}
/** Log synchronously and terminate; never continue a potentially corrupted process. */
let fatalMonitorInstalled=false;
export function installFatalErrorMonitor() {
 if(fatalMonitorInstalled)return;fatalMonitorInstalled=true;
 let terminating=false;
 const fatal=(error:unknown,origin:'uncaughtException'|'unhandledRejection')=>{
  if(terminating)process.exit(1);terminating=true;
  try{writeSync(2,JSON.stringify({timestamp:new Date().toISOString(),level:'fatal',event:'process.uncaught_exception',origin,error:describeError(error)})+'\n')}catch{/* A failed destination cannot be repaired here. */}
  process.exit(1);
 };
 process.on('uncaughtException',error=>fatal(error,'uncaughtException'));
 process.on('unhandledRejection',reason=>fatal(reason,'unhandledRejection'));
}
