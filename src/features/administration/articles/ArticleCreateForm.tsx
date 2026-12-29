'use client';

import {useEffect,useRef,useState,type ChangeEvent,type KeyboardEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import dynamic from 'next/dynamic';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import '../podcasts/podcasts.css';
import './article-create.css';

const ArticleEditor=dynamic(()=>import('./ArticleEditor'),{ssr:false,loading:()=> <p role="status">در حال بارگذاری ویرایشگر…</p>});

const COVER_LIMIT=10*1024*1024;
const TITLE_LIMIT=200, DESCRIPTION_LIMIT=2000, TAG_LIMIT=30, TAG_LENGTH=80, SLUG_LIMIT=200;
const SLUG_PATTERN=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** UI prototype: the server must later enforce all limits, image decoding and slug uniqueness. */
export function ArticleCreateForm() {
  const {language}=useLocale(),fa=language==='fa';
  const [cover,setCover]=useState<File|null>(null),[coverError,setCoverError]=useState(''),[preview,setPreview]=useState<string|null>(null);
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[slug,setSlug]=useState('');
  const [tagInput,setTagInput]=useState(''),[tags,setTags]=useState<string[]>([]),[tagError,setTagError]=useState('');
  const [pickerOpen,setPickerOpen]=useState(false);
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
    const tag=tagInput.normalize('NFKC').trim().replace(/\s+/gu,' ');
    if(!tag){setTagError(fa?'نام تگ را بنویس.':'Enter a tag.');return}
    if(tag.length>TAG_LENGTH){setTagError(fa?'تگ باید حداکثر ۸۰ نویسه باشد.':'A tag can contain at most 80 characters.');return}
    if(tags.length>=TAG_LIMIT){setTagError(fa?'حداکثر ۳۰ تگ می‌توانی اضافه کنی.':'You can add at most 30 tags.');return}
    if(tags.some(item=>item.toLocaleLowerCase()===tag.toLocaleLowerCase())){setTagError(fa?'این تگ قبلاً اضافه شده است.':'This tag has already been added.');return}
    setTags(old=>[...old,tag]);setTagInput('');setTagError('');
  }
  function tagKeyDown(event:KeyboardEvent<HTMLInputElement>) {if(event.key==='Enter'&&!event.nativeEvent.isComposing){event.preventDefault();addTag()}}
  const invalidSlug=slug.length>0&&!SLUG_PATTERN.test(slug);
  return <form className="podcast-upload-form article-create" onSubmit={event=>event.preventDefault()}>
    <p className="podcast-notice" role="status">{fa?'این فرم فعلاً پیش‌نمایش ظاهری است؛ اطلاعات و تصویر ذخیره یا ارسال نمی‌شوند.':'This is a visual preview; information and images are not saved or uploaded.'}</p>
    <section className="podcast-upload-box article-create__cover" aria-labelledby="article-cover-title">
      <div className="podcast-upload-box__heading"><span className="podcast-upload-icon article-create__thumbnail" aria-hidden="true">{preview?
        // Blob URL is a local preview.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" />:'▧'}</span><div><h3 id="article-cover-title">{fa?'کاور اصلی مقاله':'Article cover'}</h3><p>{fa?'یک تصویر برای نمایش در کارت و صفحه مقاله انتخاب کن.':'Choose an image for the article card and page.'}</p></div></div>
      <label className="podcast-file-picker"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectCover} aria-describedby="article-cover-hint article-cover-error"/><span>{cover?(fa?'تغییر تصویر کاور':'Change cover image'):(fa?'انتخاب تصویر کاور':'Choose cover image')}</span></label>
      <p id="article-cover-hint" className="podcast-upload-hint">JPG, PNG, WebP · {fa?'حداکثر ۱۰ مگابایت؛ فقط پیش‌نمایش محلی':'Maximum 10 MiB; local preview only'}</p>
      {cover&&<p className="podcast-file-name" dir="auto">{cover.name} <button type="button" className="article-create__remove" onClick={()=>{setCover(null);clearPreview();setCoverError('')}}>{fa?'حذف تصویر':'Remove image'}</button></p>}
      <p id="article-cover-error" className="podcast-input-error" role="alert">{coverError}</p>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'اطلاعات اصلی':'Article details'}</h3><p>{fa?'عنوان و توضیحات اصلی مقاله را وارد کن.':'Enter the article title and description.'}</p></div>
      <label className="podcast-field"><span>{fa?'عنوان اصلی':'Title'}</span><input type="text" maxLength={TITLE_LIMIT} value={title} onChange={event=>setTitle(event.target.value)} placeholder={fa?'عنوان مقاله را بنویس':'Enter the article title'} aria-describedby="article-title-hint"/><small id="article-title-hint" className="podcast-upload-hint">{fa?'حداکثر ۲۰۰ نویسه':'Maximum 200 characters'} · {title.length} / {TITLE_LIMIT}</small></label>
      <label className="podcast-field"><span>{fa?'توضیحات اصلی':'Description'}</span><textarea maxLength={DESCRIPTION_LIMIT} value={description} onChange={event=>setDescription(event.target.value)} rows={5} placeholder={fa?'توضیحی کوتاه درباره مقاله بنویس':'Write a short description of the article'} aria-describedby="article-description-hint"/><small id="article-description-hint" className="podcast-upload-hint">{fa?'حداکثر ۲۰۰۰ نویسه':'Maximum 2000 characters'} · {description.length} / {DESCRIPTION_LIMIT}</small></label>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'تگ‌ها':'Tags'}</h3><p>{fa?'تگ‌های مرتبط با مقاله را بنویس؛ حداکثر ۳۰ تگ، هرکدام ۸۰ نویسه.':'Add up to 30 tags, each up to 80 characters.'}</p></div>
      <div className="podcast-tag-entry"><input type="text" value={tagInput} maxLength={TAG_LENGTH} onChange={event=>{setTagInput(event.target.value);setTagError('')}} onKeyDown={tagKeyDown} placeholder={fa?'مثلاً برنامه نویسی':'For example programming'} aria-label={fa?'تگ جدید مقاله':'New article tag'} aria-invalid={!!tagError} aria-describedby="article-tag-error"/><button type="button" onClick={addTag}>{fa?'افزودن':'Add'}</button></div>
      <p id="article-tag-error" className="podcast-input-error" role="alert">{tagError}</p>
      {tags.length>0&&<div className="podcast-tag-list">{tags.map(tag=><span className="podcast-tag" key={tag}><bdi>{tag}</bdi><button type="button" aria-label={fa?`حذف تگ ${tag}`:`Remove tag ${tag}`} onClick={()=>setTags(old=>old.filter(item=>item!==tag))}>×</button></span>)}</div>}
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'اسلاگ مقاله':'Article slug'}</h3><p>{fa?'بخشی از آدرس صفحه مقاله است.':'The path segment used in the article address.'}</p></div>
      <label className="podcast-field"><span>{fa?'اسلاگ':'Slug'}</span><input type="text" dir="ltr" autoCapitalize="none" spellCheck={false} maxLength={SLUG_LIMIT} value={slug} onChange={event=>setSlug(event.target.value)} placeholder="my-article-title" aria-invalid={invalidSlug} aria-describedby="article-slug-hint article-slug-status"/>
        <small id="article-slug-hint" className="podcast-upload-hint">{fa?'حروف کوچک انگلیسی، عدد و خط تیرهٔ تکی بین کلمات؛ حداکثر ۲۰۰ نویسه.':'Lowercase English letters, digits and single hyphens between words; maximum 200 characters.'}</small></label>
      {invalidSlug&&<p className="podcast-input-error" role="alert">{fa?'فرمت اسلاگ معتبر نیست؛ ابتدا و انتها نباید خط تیره باشد.':'Invalid slug: hyphens cannot be repeated or appear at either end.'}</p>}
      <p id="article-slug-status" className="podcast-upload-hint">{fa?'یکتایی اسلاگ هنوز بررسی نمی‌شود؛ اتصال به سرور در مرحله بعد انجام می‌شود.':'Slug availability is not checked yet; server integration comes later.'}</p>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'مقاله‌های مرتبط':'Related articles'}</h3><p>{fa?'اختیاری؛ حداکثر چهار مقاله منتشرشده را انتخاب کن.':'Optional; select up to four published articles.'}</p></div>
      <button type="button" className="podcast-related-trigger" onClick={()=>setPickerOpen(true)}><span>{fa?'انتخاب مقاله‌های مرتبط':'Choose related articles'}</span><strong>{fa?'۰ / ۴':'0 / 4'}</strong></button>
    </section>
    <ArticleEditor />
    {pickerOpen&&<ArticleRelatedPicker onClose={()=>setPickerOpen(false)} />}
  </form>;
}

/** The selection UI intentionally contains no fabricated articles or network requests. */
function ArticleRelatedPicker({onClose}:{onClose:()=>void}) {
  const {language}=useLocale(),fa=language==='fa'; const [search,setSearch]=useState('');const dialog=useRef<HTMLDialogElement>(null);
  const dismiss=useBackdropDismiss<HTMLDialogElement>(onClose);
  useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();return()=>{if(element.open)element.close()}},[]);
  return <dialog ref={dialog} {...dismiss} className="podcast-picker" aria-labelledby="article-related-picker-title" onCancel={event=>{event.preventDefault();onClose()}}>
    <div className="podcast-picker__head"><div><h2 id="article-related-picker-title">{fa?'انتخاب مقاله‌های مرتبط':'Choose related articles'}</h2><p>{fa?'فقط مقاله‌های منتشرشده قابل انتخاب‌اند.':'Only published articles can be selected.'}</p></div><button type="button" onClick={onClose} aria-label={fa?'بستن':'Close'}>×</button></div>
    <div className="podcast-picker__count">{fa?'انتخاب‌شده: ۰ / ۴':'Selected: 0 / 4'}</div>
    <div className="admin-content-search podcast-picker__search"><input type="search" maxLength={100} value={search} onChange={event=>setSearch(event.target.value)} aria-label={fa?'جست‌وجوی مقاله‌های مرتبط':'Search related articles'} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'}/></div>
    <div className="podcast-picker__list podcast-picker__list--empty"><p className="podcast-picker__state" role="status">{fa?'فهرست و جست‌وجوی مقاله‌ها هنوز به سرور متصل نیست.':'Article listing and search are not connected yet.'}</p></div>
    <div className="podcast-picker__footer"><button type="button" onClick={onClose}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled>{fa?'ثبت انتخاب':'Save selection'}</button></div>
  </dialog>;
}
