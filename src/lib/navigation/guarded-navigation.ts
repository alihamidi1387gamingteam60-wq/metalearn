/** App-initiated navigation can be postponed by an active editor. */
type Router={push:(href:string)=>void;replace:(href:string)=>void};
function navigate(href:string,proceed:()=>void) {
  if(typeof window==='undefined'){proceed();return}
  let url:URL;try{url=new URL(href,window.location.href)}catch{proceed();return}
  if(url.href===window.location.href){proceed();return}
  const event=new CustomEvent('metalearn:before-navigation',{cancelable:true,detail:{href:url.href,proceed}});
  if(window.dispatchEvent(event))proceed();
}
export function guardedPush(router:Router,href:string){navigate(href,()=>router.push(href))}
export function guardedReplace(router:Router,href:string){navigate(href,()=>router.replace(href))}
