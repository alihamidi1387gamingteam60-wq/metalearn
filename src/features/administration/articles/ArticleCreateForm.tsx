'use client';

import {useCallback,useEffect,useRef,useState,type ChangeEvent,type KeyboardEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {adminGet} from '../admin-api';
import {ensureTagPrefix} from '../tag-utils';
import {RelatedArticlePicker,type RelatedArticle} from './RelatedArticlePicker';
import {ArticleSubmitDialog} from './ArticleSubmitDialog';
import {ArticleLeaveDialog} from './ArticleLeaveDialog';
import {ArticleSubmitError,submitArticle} from './article-create-api';
import {hasArticleContent,type ArticleEditorSnapshot} from './article-editor-snapshot';
import {queueArticleDraftSavedNotice,showToast} from '@/components/ui/toast/toast';
import type {JSONContent} from '@tiptap/core';
import '../podcasts/podcasts.css';
import './article-create.css';

const ArticleEditor=dynamic(()=>import('./ArticleEditor'),{ssr:false,loading:()=> <p role="status">در حال بارگذاری ویرایشگر…</p>});

const COVER_LIMIT=10*1024*1024;
const TITLE_LIMIT=100, DESCRIPTION_LIMIT=500, TAG_LIMIT=30, TAG_LENGTH=80, SLUG_LIMIT=100;
const SLUG_PATTERN=/^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/;
const normalizeExistingTags=(tags:string[])=>{const seen=new Set<string>();return tags.map(tag=>ensureTagPrefix(tag.normalize('NFKC').trim().replace(/\s/gu,'_'))).filter(tag=>{const key=tag.toLowerCase();if(seen.has(key))return false;seen.add(key);return true})};

export type ArticleInitialDraft={id:string;revisionId:string;publishedRevisionId?:string|null;workingRevisionId?:string|null;status:string;feedback:string|null;title:string;description:string;slug:string;tags:string[];content:JSONContent;cover:File|null;coverUrl:string|null;files:ReadonlyMap<string,File>;related:RelatedArticle[]};
export function ArticleCreateForm({owner=false,initialDraft,onBack,review=false,onComplete}:{owner?:boolean;initialDraft?:ArticleInitialDraft;onBack?:()=>void;review?:boolean;onComplete?:()=>void}) {
  const [generation,setGeneration]=useState(0),[editDone,setEditDone]=useState(false);
  const {language}=useLocale();
  if(editDone)return <p role="status">{onBack?<button type="button" onClick={onBack}>{language==='fa'?'بازگشت به پیش‌نویس‌ها':'Back to drafts'}</button>:<Link href="/admin/articles/mine">{language==='fa'?'بازگشت به مقاله‌های من':'Back to my articles'}</Link>}</p>;
  return <ArticleCreateFormFields key={generation} owner={owner} review={review} initialDraft={generation===0?initialDraft:undefined} onBack={onBack} onSubmitted={()=>review&&onComplete?onComplete():initialDraft?.publishedRevisionId||onBack?setEditDone(true):setGeneration(value=>value+1)} />;
}

function ArticleCreateFormFields({owner,initialDraft,onSubmitted,onBack,review}:{owner:boolean;review:boolean;initialDraft?:ArticleInitialDraft;onSubmitted:()=>void;onBack?:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';
  const [cover,setCover]=useState<File|null>(initialDraft?.cover??null),[coverError,setCoverError]=useState(''),[preview,setPreview]=useState<string|null>(initialDraft?.coverUrl??null);
  const [title,setTitle]=useState(initialDraft?.title??''),[description,setDescription]=useState(initialDraft?.description??''),[slug,setSlug]=useState(initialDraft?.slug??'');
  const [tagInput,setTagInput]=useState(''),[tags,setTags]=useState<string[]>(()=>normalizeExistingTags(initialDraft?.tags??[])),[tagError,setTagError]=useState('');
  const snapshot=useRef<(()=>ArticleEditorSnapshot)|null>(null),submitLock=useRef(false),editEpoch=useRef(0),allowLeave=useRef(false);
  const [dirty,setDirty]=useState(false),[editHasChanges,setEditHasChanges]=useState(false),[destination,setDestination]=useState<string|null>(null);
  const pendingNavigation=useRef<(()=>void)|null>(null);
  const [,setEditVersion]=useState(0);
  const markDirty=useCallback(()=>{editEpoch.current++;setDirty(true);if(initialDraft?.publishedRevisionId)setEditVersion(value=>value+1)},[initialDraft?.publishedRevisionId]);
  const registerSnapshot=useCallback((read:(()=>ArticleEditorSnapshot)|null)=>{snapshot.current=read},[]);
  const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[submission,setSubmission]=useState<'idle'|'published'|'pending'|'uncertain'>('idle');
  function reportError(message:string){if(message)showToast(message,'error')}
  const [pickerOpen,setPickerOpen]=useState(false),[related,setRelated]=useState<RelatedArticle[]>(initialDraft?.related??[]);
  const [editRef,setEditRef]=useState(initialDraft?.publishedRevisionId?{id:initialDraft.id,publishedRevisionId:initialDraft.publishedRevisionId,workingRevisionId:initialDraft.workingRevisionId??null}:null);
  const [draftRef,setDraftRef]=useState<{id:string;revisionId:string;savedSlug:string}|null>(initialDraft?{id:initialDraft.id,revisionId:initialDraft.revisionId,savedSlug:initialDraft.slug}:null);
  const revisionOptions=()=>review&&initialDraft?{reviewId:initialDraft.id,reviewRevisionId:initialDraft.revisionId}:editRef?{editId:editRef.id,publishedRevisionId:editRef.publishedRevisionId,workingRevisionId:editRef.workingRevisionId}:draftRef?{draftId:draftRef.id,revisionId:draftRef.revisionId}:{};
  const baseline=useRef<{title:string;description:string;slug:string;tags:string[];related:string[];cover:File|null;content:string;images:File[]}|null>(null);
  const currentValues=(value:ArticleEditorSnapshot)=>({title,description,slug,tags:[...tags],related:related.map(item=>item.id),cover,content:JSON.stringify(value.content),images:value.images});
  function hasRealChanges(){
    if(!editRef||!baseline.current||!snapshot.current)return dirty;
    try{const now=currentValues(snapshot.current()),before=baseline.current;return now.title!==before.title||now.description!==before.description||now.slug!==before.slug||now.cover!==before.cover||now.content!==before.content||JSON.stringify(now.tags)!==JSON.stringify(before.tags)||JSON.stringify(now.related)!==JSON.stringify(before.related)||now.images.length!==before.images.length||now.images.some((file,index)=>file!==before.images[index])}catch{return true}
  }
  useEffect(()=>{
    if(!editRef||baseline.current||!snapshot.current)return;
    try{baseline.current=currentValues(snapshot.current())}catch{/* editor is not ready yet */}
  });
  useEffect(()=>{
    if(!editRef||!dirty)return;
    const timer=window.setTimeout(()=>setEditHasChanges(hasRealChanges()),0);
    return()=>window.clearTimeout(timer);
  });
  useEffect(()=>{
    if(!dirty||submission==='published'||submission==='pending')return;
    const unload=(event:BeforeUnloadEvent)=>{if(!allowLeave.current&&hasRealChanges()){event.preventDefault();event.returnValue=''}};
    const click=(event:MouseEvent)=>{if(!hasRealChanges()||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;const element=event.target instanceof window.Element?event.target.closest('a[href]'):null;if(!(element instanceof window.HTMLAnchorElement)||element.hasAttribute('download')||(element.target&&element.target!=='_self'))return;const target=new URL(element.href,window.location.href),current=new URL(window.location.href);if(!['http:','https:'].includes(target.protocol)||(target.origin===current.origin&&target.pathname===current.pathname&&target.search===current.search))return;event.preventDefault();event.stopImmediatePropagation();pendingNavigation.current=null;setDestination(target.href)};
    const currentUrl=window.location.href,currentState=window.history.state;
    const back=(event:PopStateEvent)=>{if(allowLeave.current||!hasRealChanges()||window.location.href===currentUrl)return;const target=window.location.href;event.stopImmediatePropagation();window.history.pushState(currentState,'',currentUrl);pendingNavigation.current=null;setDestination(target)};
    const navigate=(event:Event)=>{const value=(event as CustomEvent<{href:string;proceed:()=>void}>).detail;if(allowLeave.current||!hasRealChanges()||!value||typeof value.href!=='string'||typeof value.proceed!=='function')return;event.preventDefault();pendingNavigation.current=value.proceed;setDestination(value.href)};
    window.addEventListener('metalearn:before-navigation',navigate);window.addEventListener('beforeunload',unload);window.addEventListener('popstate',back,true);document.addEventListener('click',click,true);return()=>{window.removeEventListener('metalearn:before-navigation',navigate);window.removeEventListener('beforeunload',unload);window.removeEventListener('popstate',back,true);document.removeEventListener('click',click,true)};
  });
  const [draftSaved,setDraftSaved]=useState(false),[bodyReady,setBodyReady]=useState(false);
  const onContentChange=useCallback((value:boolean)=>setBodyReady(value),[]);
  const [slugResult,setSlugResult]=useState<{slug:string;status:'available'|'taken'|'error'}|null>(null);
  useEffect(()=>{if(!SLUG_PATTERN.test(slug)||slug.length>SLUG_LIMIT)return;let active=true;const timer=window.setTimeout(()=>{void adminGet<{available:boolean}>(`articles/slug-availability?slug=${encodeURIComponent(slug)}`).then(data=>{if(active)setSlugResult({slug,status:typeof data.available!=='boolean'?'error':data.available?'available':'taken'})}).catch(()=>{if(active)setSlugResult({slug,status:'error'})})},500);return()=>{active=false;window.clearTimeout(timer)}},[slug]);
  const previewRef=useRef<string|null>(null);
  useEffect(()=>()=>{if(previewRef.current)URL.revokeObjectURL(previewRef.current)},[]);
  function clearPreview(){if(previewRef.current)URL.revokeObjectURL(previewRef.current);previewRef.current=null;setPreview(null)}
  function selectCover(event:ChangeEvent<HTMLInputElement>) {
    const file=event.currentTarget.files?.[0]; event.currentTarget.value=''; if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setCoverError(fa?'فقط تصویر JPG، PNG یا WebP انتخاب کن.':'Choose a JPG, PNG or WebP image.');return}
    if(!file.size||file.size>COVER_LIMIT){setCoverError(fa?'حجم تصویر باید بیشتر از صفر و حداکثر ۱۰ مگابایت باشد.':'Image must be non-empty and at most 10 MiB.');return}
    clearPreview();const url=URL.createObjectURL(file);previewRef.current=url;setPreview(url);setCoverError('');setCover(file);
  }
  function addTag() {
    const tag=ensureTagPrefix(tagInput.normalize('NFKC').trim().replace(/\s/gu,'_'));
    if(!tag||!tag.slice(1).trim()){setTagError(fa?'نام تگ را بنویس.':'Enter a tag.');return}
    if(tag.length>TAG_LENGTH){setTagError(fa?'تگ باید حداکثر ۸۰ نویسه باشد.':'A tag can contain at most 80 characters.');return}
    if(tags.length>=TAG_LIMIT){setTagError(fa?'حداکثر ۳۰ تگ می‌توانی اضافه کنی.':'You can add at most 30 tags.');return}
    if(tags.some(item=>ensureTagPrefix(item.normalize('NFKC').trim().replace(/\s/gu,'_')).toLowerCase()===tag.toLowerCase())){setTagError(fa?'این تگ قبلاً اضافه شده است.':'This tag has already been added.');return}
    setTags(old=>[...old,tag]);setTagInput('');setTagError('');
  }
  function tagKeyDown(event:KeyboardEvent<HTMLInputElement>) {if(event.key==='Enter'&&!event.nativeEvent.isComposing){event.preventDefault();addTag()}}
  const invalidLengths=title.length>TITLE_LIMIT||description.length>DESCRIPTION_LIMIT||slug.length>SLUG_LIMIT;
  const invalidExistingTags=tags.some(tag=>tag.length>TAG_LENGTH||!tag.slice(1).trim());
  const canSubmit=!invalidLengths&&bodyReady&&tags.length>0&&!!cover&&!!title.trim()&&!!description.trim()&&SLUG_PATTERN.test(slug)&&!coverError&&!tagError&&!invalidExistingTags&&!tagInput.trim()&&!(slugResult?.slug===slug&&slugResult.status==='taken'&&slug!==draftRef?.savedSlug)&&submission==='idle'&&!busy&&(!editRef||(dirty&&editHasChanges));
  function requestConfirmation(){if(!canSubmit)return;if(editRef&&!hasRealChanges()){reportError(fa?'تغییری در مقاله وجود ندارد.':'There are no changes.');return}try{const value=snapshot.current?.();if(!value||!hasArticleContent(value.content)){reportError(fa?'متن یا تصویر مقاله را وارد کن.':'Add article text or an image.');return}setConfirm(true)}catch{reportError(fa?'تصویر متن در دسترس نیست؛ آن را دوباره انتخاب کن.':'An image is unavailable; select it again.')}}
  async function submit(){
   if(!canSubmit||!cover||submitLock.current||(editRef&&!hasRealChanges()))return;let value:ArticleEditorSnapshot;
   try{const read=snapshot.current;if(!read)throw Error('EDITOR');value=read();if(!hasArticleContent(value.content))throw Error('EMPTY')}catch{setConfirm(false);reportError(fa?'متن یا تصاویر مقاله آماده نیستند.':'The article content is not ready.');return}
   submitLock.current=true;setConfirm(false);setBusy(true);
   try{const result=await submitArticle({title:title.trim(),description:description.trim(),slug,tags,related:related.map(item=>item.id),confirmation:owner||review?'تایید نهایی':'ارسال برای بررسی',content:value.content,cover,images:value.images,...revisionOptions()});if(result.status==='draft')throw Error('INVALID_RESULT');allowLeave.current=true;setSubmission(result.status);showToast(result.status==='published'?{fa:'مقاله منتشر شد.',en:'Article published.'}:{fa:'مقاله برای بررسی ارسال شد.',en:'Article submitted for review.'},'success');onSubmitted()}
   catch(error){const code=error instanceof ArticleSubmitError?error.code:'OUTCOME_UNCERTAIN';if(code==='OUTCOME_UNCERTAIN')setSubmission('uncertain');reportError(code==='NO_CHANGES'?(fa?'تغییری نسبت به نسخه منتشرشده وجود ندارد.':'There are no changes compared with the published version.'):code==='SLUG_TAKEN'?(fa?'این اسلاگ هم‌زمان استفاده شده؛ اسلاگ دیگری انتخاب کن.':'This slug was taken; choose another one.'):code==='RELATED_UNAVAILABLE'?(fa?'یکی از مقاله‌های مرتبط دیگر منتشرشده نیست.':'A related article is no longer published.'):code==='OUTCOME_UNCERTAIN'?(fa?'نتیجه ثبت نامشخص است؛ پیش از تلاش دوباره فهرست مقاله‌ها و صف خودت را بررسی کن.':'The result is uncertain; check your lists before retrying.'):code==='FORBIDDEN'?(fa?'نشست یا مجوز ثبت معتبر نیست.':'Your session or permission is invalid.'):(fa?'ثبت مقاله انجام نشد؛ اطلاعات و اتصال را بررسی کن.':'The article was not submitted; check your input and connection.'))}
   finally{submitLock.current=false;setBusy(false)}
  }
  async function saveDraft(){
   if(submitLock.current||busy||submission!=='idle'||(editRef&&(!dirty||!hasRealChanges())))return false;
   if(invalidLengths||coverError||tagError||invalidExistingTags||tagInput.trim()||(slug&&!SLUG_PATTERN.test(slug))){reportError(fa?'برای ذخیره پیش‌نویس خطاهای فرم را اصلاح و تگ ناتمام را اضافه یا پاک کن.':'Fix form errors and add or clear the unfinished tag before saving.');return false;}
   const savedEpoch=editEpoch.current;
   let value:ArticleEditorSnapshot;try{if(!snapshot.current)throw Error('EDITOR');value=snapshot.current()}catch{reportError(fa?'ویرایشگر یا تصاویر آماده نیستند.':'The editor or images are not ready.');return false}
   submitLock.current=true;setBusy(true);setDraftSaved(false);
   try{const result=await submitArticle({title:title.trim(),description:description.trim(),slug,tags,related:related.map(item=>item.id),confirmation:'draft',content:value.content,cover,images:value.images,...revisionOptions()},true);if(result.status!=='draft')throw Error('INVALID_RESULT');if(editRef)baseline.current=currentValues(value);setDraftRef({id:result.id,revisionId:result.revisionId,savedSlug:slug});if(editRef)setEditRef({...editRef,workingRevisionId:result.revisionId});setDraftSaved(true);showToast({fa:'پیش‌نویس ذخیره شد.',en:'Draft saved.'},'success');if(editEpoch.current!==savedEpoch){reportError(fa?'پس از شروع ذخیره تغییرات تازه‌ای ایجاد شد؛ پیش از خروج دوباره ذخیره کن.':'The form changed while saving. Save again before leaving.');return false}setEditHasChanges(false);setDirty(false);return true}
   catch(error){const code=error instanceof ArticleSubmitError?error.code:'OUTCOME_UNCERTAIN';if(code==='OUTCOME_UNCERTAIN')setSubmission('uncertain');reportError(code==='NO_CHANGES'?(fa?'تغییری نسبت به نسخه منتشرشده وجود ندارد.':'There are no changes compared with the published version.'):code==='SLUG_TAKEN'?(fa?'این اسلاگ قبلاً استفاده شده است.':'This slug is already in use.'):code==='CONFLICT'?(fa?'پیش‌نویس تغییر کرده است؛ دوباره آن را باز کن.':'The draft has changed; reopen it.'):code==='OUTCOME_UNCERTAIN'?(fa?'نتیجه ذخیره نامشخص است؛ پیش‌نویس‌ها را بررسی کن.':'Save result is uncertain; check your drafts.'):(fa?'ذخیرهٔ پیش‌نویس انجام نشد.':'Could not save draft.'));return false}
   finally{submitLock.current=false;setBusy(false)}
  }
  function leave(){if(!destination)return;allowLeave.current=true;const proceed=pendingNavigation.current;pendingNavigation.current=null;if(proceed)proceed();else if(destination==='internal'&&onBack)onBack();else window.location.assign(destination)}
  function requestBack(){if(!onBack)return;if(dirty&&hasRealChanges()){pendingNavigation.current=null;setDestination('internal')}else onBack()}
  async function saveAndLeave(){if(await saveDraft()){if(destination&&destination!=='internal'){queueArticleDraftSavedNotice(destination);pendingNavigation.current=null}leave()}}
  const invalidSlug=slug.length>0&&(slug.length>SLUG_LIMIT||!SLUG_PATTERN.test(slug));
  const slugTaken=!!slug&&!invalidSlug&&slugResult?.slug===slug&&slugResult.status==='taken'&&slug!==draftRef?.savedSlug;
  return <form className="podcast-upload-form article-create" onChange={markDirty} onSubmit={event=>event.preventDefault()}>
    {onBack&&(editRef||review)&&<button type="button" className="article-drafts__back" disabled={busy} onClick={requestBack}>{review?(fa?'بازگشت به بررسی':'Back to review'):(fa?'بازگشت به پیش‌نویس‌ها':'Back to drafts')}</button>}
    {initialDraft?.feedback&&!draftSaved&&<p className="podcast-notice">{fa?'دلیل نیاز به اصلاح: ':'Changes requested: '}{initialDraft.feedback}</p>}
    <section className="podcast-upload-box article-create__cover" aria-labelledby="article-cover-title">
      <div className="podcast-upload-box__heading"><span className="podcast-upload-icon article-create__thumbnail" aria-hidden="true">{preview?
        // Blob URL is a local preview.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" />:'▧'}</span><div><h3 id="article-cover-title">{fa?'کاور اصلی مقاله':'Article cover'}</h3><p>{fa?'یک تصویر برای نمایش در کارت و صفحه مقاله انتخاب کن.':'Choose an image for the article card and page.'}</p></div></div>
      <label className="podcast-file-picker"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectCover} aria-describedby="article-cover-hint article-cover-error"/><span>{cover?(fa?'تغییر تصویر کاور':'Change cover image'):(fa?'انتخاب تصویر کاور':'Choose cover image')}</span></label>
      <p id="article-cover-hint" className="podcast-upload-hint">JPG, PNG, WebP · {fa?'حداکثر ۱۰ مگابایت · نسبت پیشنهادی ۱۶:۹ (۱۶۰۰×۹۰۰ پیکسل)':'Maximum 10 MiB · Recommended 16:9 (1600×900 pixels)'}</p>
      {cover&&<p className="podcast-file-name" dir="auto">{cover.name} <button type="button" className="article-create__remove" onClick={()=>{markDirty();setCover(null);clearPreview();setCoverError('')}}>{fa?'حذف تصویر':'Remove image'}</button></p>}
      <p id="article-cover-error" className="podcast-input-error" role="alert">{coverError}</p>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'اطلاعات اصلی':'Article details'}</h3><p>{fa?'عنوان و توضیحات اصلی مقاله را وارد کن.':'Enter the article title and description.'}</p></div>
      <label className="podcast-field"><span>{fa?'عنوان اصلی':'Title'}</span><input type="text" maxLength={TITLE_LIMIT} value={title} onChange={event=>setTitle(event.target.value)} placeholder={fa?'عنوان مقاله را بنویس':'Enter the article title'} aria-invalid={title.length>TITLE_LIMIT} aria-describedby="article-title-hint"/><small id="article-title-hint" className="podcast-upload-hint">{fa?'حداکثر ۱۰۰ نویسه':'Maximum 100 characters'} · <bdi dir="ltr">{title.length} / {TITLE_LIMIT}</bdi></small></label>
      <label className="podcast-field"><span>{fa?'توضیحات اصلی':'Description'}</span><textarea maxLength={DESCRIPTION_LIMIT} value={description} onChange={event=>setDescription(event.target.value)} rows={5} aria-invalid={description.length>DESCRIPTION_LIMIT} placeholder={fa?'توضیحی کوتاه درباره مقاله بنویس':'Write a short description of the article'} aria-describedby="article-description-hint"/><small id="article-description-hint" className="podcast-upload-hint">{fa?'حداکثر ۵۰۰ نویسه':'Maximum 500 characters'} · <bdi dir="ltr">{description.length} / {DESCRIPTION_LIMIT}</bdi></small></label>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'تگ‌ها':'Tags'}</h3><p>{fa?'تگ‌های مرتبط را بنویس؛ # خودکار اضافه می‌شود. حداکثر ۳۰ تگ، هرکدام ۸۰ نویسه.':'Add up to 30 tags, each up to 80 characters.'}</p></div>
      <div className="podcast-tag-entry"><input type="text" value={tagInput} maxLength={TAG_LENGTH} onChange={event=>{setTagInput(event.target.value.replace(/\s/gu,'_'));setTagError('')}} onKeyDown={tagKeyDown} placeholder={fa?'مثلاً برنامه_نویسی':'For example programming'} aria-label={fa?'تگ جدید مقاله':'New article tag'} aria-invalid={!!tagError} aria-describedby="article-tag-error"/><button type="button" onClick={addTag}>{fa?'افزودن':'Add'}</button></div>
      <p id="article-tag-error" className="podcast-input-error" role="alert">{tagError}</p>
      {invalidExistingTags&&<p className="podcast-input-error" role="alert">{fa?'یک تگ قدیمی خالی یا بعد از افزودن # بیش از ۸۰ نویسه است؛ آن را حذف و اصلاح کن.':'A saved tag is empty or exceeds 80 characters with #; remove and correct it.'}</p>}
      {tags.length>0&&<div className="podcast-tag-list">{tags.map(tag=><span className="podcast-tag" key={tag}><bdi>{tag}</bdi><button type="button" aria-label={fa?`حذف تگ ${tag}`:`Remove tag ${tag}`} onClick={()=>{markDirty();setTags(old=>old.filter(item=>item!==tag))}}>×</button></span>)}</div>}
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'اسلاگ مقاله':'Article slug'}</h3><p>{fa?'بخشی از آدرس صفحه مقاله است.':'The path segment used in the article address.'}</p></div>
      <label className="podcast-field"><span>{fa?'اسلاگ':'Slug'}</span><input type="text" dir="ltr" autoCapitalize="none" spellCheck={false} maxLength={SLUG_LIMIT} value={slug} onChange={event=>setSlug(event.target.value.replace(/\s/gu,'-'))} placeholder="my-article-title" aria-invalid={invalidSlug||slugTaken} aria-describedby="article-slug-hint article-slug-status"/>
        <small id="article-slug-hint" className="podcast-upload-hint">{fa?'حروف کوچک انگلیسی، عدد و خط تیرهٔ تکی بین کلمات؛ حداکثر ۱۰۰ نویسه.':'Lowercase English letters, digits and single hyphens between words; maximum 100 characters.'} · <bdi dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(slug.length)} / {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(SLUG_LIMIT)}</bdi></small></label>
      {invalidSlug&&<p className="podcast-input-error" role="alert">{fa?'فرمت اسلاگ معتبر نیست؛ ابتدا و انتها نباید خط تیره باشد.':'Invalid slug: hyphens cannot be repeated or appear at either end.'}</p>}
      <p id="article-slug-status" className={slugTaken?'podcast-input-error':'podcast-upload-hint'} role="status">{!slug||invalidSlug?'':slugResult?.slug!==slug?(fa?'در حال بررسی اسلاگ…':'Checking slug…'):(slugResult.status==='available'||slug===draftRef?.savedSlug)?(fa?'این اسلاگ در حال حاضر آزاد است؛ هنگام ذخیره دوباره بررسی خواهد شد.':'This slug is currently available; it must be checked again when saving.'):slugResult.status==='taken'?(fa?'این اسلاگ قبلاً استفاده شده است.':'This slug is already in use.'):(fa?'بررسی اسلاگ ممکن نشد؛ اتصال و نشست را بررسی کن.':'Could not check the slug; check your connection and session.')}</p>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'مقاله‌های مرتبط':'Related articles'}</h3><p>{fa?'اختیاری؛ حداکثر چهار مقاله منتشرشده را انتخاب کن.':'Optional; select up to four published articles.'}</p></div>
      <button type="button" className="podcast-related-trigger" onClick={()=>setPickerOpen(true)}><span>{fa?'انتخاب مقاله‌های مرتبط':'Choose related articles'}</span><strong>{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(related.length)} / {fa?'۴':'4'}</strong></button>
      {related.length>0&&<div className="podcast-related-selected">{related.map(item=><span className="podcast-tag" key={item.id}><bdi>{item.title}</bdi><button type="button" aria-label={fa?`حذف ${item.title}`:`Remove ${item.title}`} onClick={()=>{markDirty();setRelated(old=>old.filter(entry=>entry.id!==item.id))}}>×</button></span>)}</div>}
    </section>
    <ArticleEditor onSnapshotReady={registerSnapshot} onContentChange={onContentChange} onEdit={markDirty} initialContent={initialDraft?.content} initialFiles={initialDraft?.files} />
    <div className="podcast-form-footer">{onBack&&!editRef&&!review&&<button type="button" disabled={busy} onClick={requestBack}>{fa?'انصراف':'Cancel'}</button>}{!review&&<button type="button" disabled={busy||submission!=='idle'||(!!editRef&&(!dirty||!editHasChanges))||invalidLengths||!!coverError||!!tagError||invalidExistingTags||!!tagInput.trim()||!!(slug&&!SLUG_PATTERN.test(slug))} onClick={()=>void saveDraft()}>{fa?'ذخیرهٔ پیش‌نویس':'Save draft'}</button>}<p>{fa?'کاور، عنوان، توضیح، حداقل یک تگ، اسلاگ و محتوای مقاله الزامی است.':'Cover, title, description, at least one tag, slug and article content are required.'}</p><button type="button" disabled={!canSubmit} onClick={requestConfirmation}>{busy?(fa?'در حال ثبت…':'Submitting…'):owner||review?(fa?'تأیید و انتشار':'Confirm and publish'):(fa?'ارسال برای بررسی':'Submit for review')}</button></div>
    {destination&&<ArticleLeaveDialog canSave={!review} fa={fa} busy={busy} onStay={()=>setDestination(null)} onDiscard={leave} onSave={()=>void saveAndLeave()}/>}
    {confirm&&<ArticleSubmitDialog owner={owner||review} editing={!!editRef||review} fa={fa} onCancel={()=>setConfirm(false)} onConfirm={()=>void submit()}/>}
    {pickerOpen&&<RelatedArticlePicker excludeId={editRef?.id} selected={related} onCancel={()=>setPickerOpen(false)} onSave={items=>{markDirty();setRelated(items);setPickerOpen(false)}} />}
  </form>;
}
