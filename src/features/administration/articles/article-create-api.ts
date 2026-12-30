import type {JSONContent} from '@tiptap/core';
export type ArticleCreateRequest={title:string;description:string;slug:string;tags:string[];related:string[];confirmation:string;content:JSONContent;cover:File|null;images:File[];draftId?:string;revisionId?:string;editId?:string;publishedRevisionId?:string;workingRevisionId?:string|null;reviewId?:string;reviewRevisionId?:string};
export class ArticleSubmitError extends Error {constructor(public code:string){super(code)}}
/** Final writes are never replayed automatically; an interrupted response may have committed. */
export async function submitArticle(input:ArticleCreateRequest,draft=false):Promise<{id:string;revisionId:string;status:'published'|'pending'|'draft'}> {
 const csrf=await fetch('/api/v1/admin/csrf',{credentials:'same-origin',cache:'no-store'}).catch(()=>{throw new ArticleSubmitError('CSRF_UNAVAILABLE')});
 if(!csrf.ok)throw new ArticleSubmitError('CSRF_UNAVAILABLE');const body=await csrf.json().catch(()=>null),token:unknown=body?.data?.csrfToken;
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new ArticleSubmitError('CSRF_UNAVAILABLE');
 const {cover,images,...metadata}=input,form=new FormData();form.append('metadata',JSON.stringify(metadata));if(cover)form.append('cover',cover);for(const image of images)form.append('images',image);
 let response:Response;try{response=await fetch(`/api/v1/admin/articles/${draft?'draft':'submit'}`,{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':token},body:form})}catch{throw new ArticleSubmitError('OUTCOME_UNCERTAIN')}
 const result=await response.json().catch(()=>null);
 if(!response.ok){const code=result?.error?.code;throw new ArticleSubmitError(response.status>=500?'OUTCOME_UNCERTAIN':typeof code==='string'?code:'INVALID')}
 if(response.status!==201||typeof result?.data?.id!=='string'||typeof result?.data?.revisionId!=='string'||!(draft?['draft']:['published','pending']).includes(result?.data?.status))throw new ArticleSubmitError('OUTCOME_UNCERTAIN');
 return result.data;
}
