const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** UUID bytes encoded as canonical, unpadded base64url; not encryption or an authorization token. */
export function podcastSlug(id:string):string {
 if(!uuidPattern.test(id))throw new Error('Invalid podcast ID');
 const hex=id.replace(/-/g,'').toLowerCase();let bytes='';
 for(let i=0;i<hex.length;i+=2)bytes+=String.fromCharCode(parseInt(hex.slice(i,i+2),16));
 return btoa(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function podcastIdFromSlug(slug:string):string|null {
 if(!/^[A-Za-z0-9_-]{22}$/.test(slug))return null;
 try {
  const bytes=atob(slug.replace(/-/g,'+').replace(/_/g,'/')+'==');
  if(bytes.length!==16)return null;
  const hex=Array.from(bytes,char=>char.charCodeAt(0).toString(16).padStart(2,'0')).join('');
  const id=`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  return uuidPattern.test(id)&&podcastSlug(id)===slug?id:null;
 }catch{return null}
}
export function podcastHref(id:string) {return `/podcasts/${podcastSlug(id)}`}
const numberFormats={fa:new Intl.NumberFormat('fa',{useGrouping:false}),en:new Intl.NumberFormat('en',{useGrouping:false})};
const twoDigitFormats={fa:new Intl.NumberFormat('fa',{useGrouping:false,minimumIntegerDigits:2}),en:new Intl.NumberFormat('en',{useGrouping:false,minimumIntegerDigits:2})};
export function podcastDuration(seconds:number,locale:'fa'|'en'='fa') {
 if(!Number.isFinite(seconds)||seconds<=0)return null;
 const total=Math.floor(seconds),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),rest=total%60;
 const plain=numberFormats[locale],two=twoDigitFormats[locale];
 return hours?`${plain.format(hours)}:${two.format(minutes)}:${two.format(rest)}`:`${plain.format(minutes)}:${two.format(rest)}`;
}
