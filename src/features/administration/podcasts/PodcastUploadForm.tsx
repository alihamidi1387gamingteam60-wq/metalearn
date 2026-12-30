'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';
import {useEffect,useRef,useState, type ChangeEvent, type KeyboardEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {useRouter} from 'next/navigation';
import {showToast} from '@/components/ui/toast/toast';
import {uploadPodcast,editPodcast,stagePodcastAudio,discardPodcastAudio,EditRateLimitError} from './podcast-upload-api';
import {PodcastSubmitDialog} from './PodcastSubmitDialog';
import {editErrorMessage} from './podcast-edit-errors';
import {RelatedPodcastPicker, type RelatedPodcast} from './RelatedPodcastPicker';
import {ensureTagPrefix} from '../tag-utils';

const AUDIO_LIMIT=100*1024*1024;
const COVER_LIMIT=10*1024*1024;
const TITLE_LIMIT=100;
const extension=(name:string)=>name.split('.').pop()?.toLowerCase()??'';
const normalizeTag=(value:string)=>value.normalize('NFKC').trimStart().replace(/^#\s+/u,'#').replace(/\s+/gu,'_');
const sizeText=(bytes:number,fa:boolean)=>`${new Intl.NumberFormat(fa?'fa-IR':'en-US',{maximumFractionDigits:1}).format(bytes/1024/1024)} ${fa?'مگابایت':'MB'}`;

export type PodcastEditInitial={id:string;revisionId:string;title:string;description:string;tags:string[];related:RelatedPodcast[]};
export function PodcastUploadForm({owner,onSubmitted,edit,review=false}:{owner:boolean;onSubmitted:()=>void;edit?:PodcastEditInitial;review?:boolean}) {
  const {language}=useLocale(),fa=language==='fa';const router=useRouter();
  const [fileRevision,setFileRevision]=useState(0);
  const progressRef=useRef<HTMLDivElement>(null),audioInput=useRef<HTMLInputElement>(null),coverInput=useRef<HTMLInputElement>(null),uploadLock=useRef(false);
  const [outcome,setOutcome]=useState<'idle'|'success'|'error'>('idle');
  const [committed,setCommitted]=useState(false);
  const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState<number|null>(null),[uploaded,setUploaded]=useState(false),[submitError,setSubmitError]=useState('');
  const [audio,setAudio]=useState<File|null>(null),[cover,setCover]=useState<File|null>(null);
  const [staged,setStaged]=useState<string|null>(null),[staging,setStaging]=useState(false);
  const stagedRef=useRef<string|null>(null),stageController=useRef<AbortController|null>(null),stageSequence=useRef(0);
  useEffect(()=>{function abandon(){++stageSequence.current;stageController.current?.abort();if(stagedRef.current){void discardPodcastAudio(stagedRef.current).catch(()=>{});stagedRef.current=null}}function pagehide(){abandon()}function pageshow(event:PageTransitionEvent){if(event.persisted){setAudio(null);setStaged(null);setStaging(false);setOutcome('idle');setProgress(null);setFileRevision(v=>v+1)}}window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);return()=>{window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow);abandon()}},[]);
  const [coverPreview,setCoverPreview]=useState<string|null>(null);
  const previewRef=useRef<string|null>(null);
  useEffect(()=>()=>{if(previewRef.current)URL.revokeObjectURL(previewRef.current)},[]);
  function clearCoverPreview(){if(previewRef.current)URL.revokeObjectURL(previewRef.current);previewRef.current=null;setCoverPreview(null)}
  const [audioError,setAudioError]=useState(''),[coverError,setCoverError]=useState('');
  const [title,setTitle]=useState(edit?.title??''),[description,setDescription]=useState(edit?.description??'');
  const [related,setRelated]=useState<RelatedPodcast[]>(edit?.related??[]);
  const [pickerOpen,setPickerOpen]=useState(false);
  const [tagInput,setTagInput]=useState(''),[tags,setTags]=useState<string[]>(edit?.tags??[]),[tagError,setTagError]=useState('');
  function selectFile(event:ChangeEvent<HTMLInputElement>,kind:'audio'|'cover') {
    const file=event.target.files?.[0]??null;
    const setFile=kind==='audio'?setAudio:setCover, setError=kind==='audio'?setAudioError:setCoverError;
    if(kind==='cover')clearCoverPreview();
    else {++stageSequence.current;stageController.current?.abort();stageController.current=null;if(stagedRef.current)void discardPodcastAudio(stagedRef.current).catch(()=>{});stagedRef.current=null;setStaged(null);setStaging(false)}
    setFile(null);setError('');if(kind==='audio'){setOutcome('idle');setProgress(null);setUploaded(false)}
    if(!file)return;
    const valid=kind==='audio'?['mp3','m4a']:['jpg','jpeg','png','webp'];
    if(kind==='cover' ? !['image/jpeg','image/png','image/webp'].includes(file.type) : !valid.includes(extension(file.name))) {
      setError(kind==='audio'?(fa?'فقط فایل MP3 یا M4A انتخاب کن.':'Choose an MP3 or M4A file.'):(fa?'فقط تصویر JPG، PNG یا WebP انتخاب کن.':'Choose a JPG, PNG or WebP image.'));
      event.target.value='';return;
    }
    if(file.size===0||file.size>(kind==='audio'?AUDIO_LIMIT:COVER_LIMIT)) {
      setError(kind==='audio'?(fa?'حجم فایل صوتی باید بیشتر از صفر و حداکثر ۱۰۰ مگابایت باشد.':'Audio must be non-empty and at most 100 MiB.'):(fa?'حجم تصویر باید بیشتر از صفر و حداکثر ۱۰ مگابایت باشد.':'Cover must be non-empty and at most 10 MiB.'));
      event.target.value='';return;
    }
    setFile(file);if(kind==='audio'){const controller=new AbortController(),sequence=stageSequence.current;stageController.current=controller;setStaging(true);setProgress(0);setUploaded(false);void stagePodcastAudio(file,controller.signal,value=>{if(sequence===stageSequence.current)setProgress(value)},()=>{if(sequence===stageSequence.current)setUploaded(true)}).then(id=>{if(sequence!==stageSequence.current){void discardPodcastAudio(id).catch(()=>{});return}stagedRef.current=id;setStaged(id);setOutcome('success')}).catch((error:unknown)=>{if(sequence===stageSequence.current){if(audioInput.current)audioInput.current.value='';const code=error instanceof Error?error.message:'';setAudioError(code==='INVALID_AUDIO'?(fa?'فرمت یا محتوای فایل صوتی قابل پشتیبانی نیست، فایل خراب است یا بررسی آن ممکن نشد. یک فایل MP3 یا M4A معتبر انتخاب کن؛ تغییر پسوند به‌تنهایی کافی نیست.':'The audio format or content is unsupported, corrupt, or could not be checked. Choose a valid MP3 or M4A; renaming the extension is not enough.'):code==='AUDIO_TOO_LARGE'?(fa?'حجم فایل صوتی نباید بیشتر از ۱۰۰ مگابایت باشد.':'Audio must not exceed 100 MiB.'):code==='ACCESS_DENIED'?(fa?'اجازه آپلود نداری یا نشستت منقضی شده است.':'You do not have upload access or your session has expired.'):code==='RATE_LIMITED'?(fa?'تعداد درخواست‌های آپلود زیاد است؛ بعداً دوباره تلاش کن.':'Too many upload attempts; try again later.'):code==='BUSY'?(fa?'ظرفیت آپلود موقتاً پر است؛ کمی بعد دوباره تلاش کن و فایل را انتخاب کن.':'Upload capacity is temporarily full; try again later and select the file again.'):(fa?'آپلود صوت انجام نشد؛ اتصال را بررسی کن و دوباره فایل را انتخاب کن.':'Audio upload failed; check your connection and select the file again.'));setOutcome('error')}}).finally(()=>{if(sequence===stageSequence.current)setStaging(false)})}if(kind==='cover'){const url=URL.createObjectURL(file);previewRef.current=url;setCoverPreview(url)}
  }
  function removeSelectedAudio() {
    ++stageSequence.current;stageController.current?.abort();stageController.current=null;
    if(stagedRef.current)void discardPodcastAudio(stagedRef.current).catch(()=>setAudioError(fa?'پاک‌سازی فایل موقت تأیید نشد؛ فایل پس از انقضا پاک می‌شود.':'Temporary file cleanup could not be confirmed; it will expire.'));
    stagedRef.current=null;setStaged(null);setStaging(false);setAudio(null);setAudioError('');
    setOutcome('idle');setProgress(null);setUploaded(false);if(audioInput.current)audioInput.current.value='';
  }
  function removeSelectedCover() {
    setCover(null);setCoverError('');clearCoverPreview();if(coverInput.current)coverInput.current.value='';
  }
  function addTag() {
    const tag=ensureTagPrefix(normalizeTag(tagInput));
    if(tags.length>=30){setTagError(fa?'حداکثر ۳۰ تگ می‌توانی اضافه کنی.':'You can add at most 30 tags.');return;}
    if(!tag.slice(1).trim()){setTagError(fa?'بعد از # نام تگ را بنویس.':'Enter a tag name after #.');return;}
    if(tag.length>80){setTagError(fa?'تگ نباید بیشتر از ۸۰ نویسه باشد.':'Tags must be at most 80 characters.');return;}
    if(tags.some(existing=>ensureTagPrefix(existing.normalize('NFKC')).toLowerCase()===tag.toLowerCase())){setTagError(fa?'این تگ قبلاً اضافه شده است.':'This tag is already added.');return;}
    setTags(previous=>[...previous,tag]);setTagInput('');setTagError('');
  }
  function tagKeyDown(event:KeyboardEvent<HTMLInputElement>) {
    if(event.key==='Enter'&&!event.nativeEvent.isComposing){event.preventDefault();addTag();}
  }
  function removeTag(tag:string){setTags(previous=>previous.filter(item=>item!==tag));}
  const changed=!edit||!!audio||!!cover||title.trim()!==edit.title||description.trim()!==edit.description||JSON.stringify(tags)!==JSON.stringify(edit.tags)||JSON.stringify(related.map(x=>x.id))!==JSON.stringify(edit.related.map(x=>x.id));
  const valid=description.length<=1000&&changed&&!audioError&&!coverError&&(!audio||!!staged)&&!staging&&(!!edit||!!audio&&!!staged&&!!cover)&&!!title.trim()&&title.length<=TITLE_LIMIT&&!!description.trim()&&tags.length>0&&!tagInput.trim();
  async function submit() {
    if(!valid||uploadLock.current||(!edit&&(!staged||!cover)))return;
    uploadLock.current=true;setConfirm(false);setBusy(true);setSubmitError('');
    if(typeof window.requestAnimationFrame==='function')window.requestAnimationFrame(()=>progressRef.current?.scrollIntoView?.({block:'center'}));
    try {
      const common={title:title.trim(),description:description.trim(),tags,related:related.map(item=>item.id),confirmation:owner?'تایید نهایی':'ارسال برای بررسی'};
      const result=edit?await editPodcast({...common,id:edit.id,revisionId:edit.revisionId,stagedAudio:staged,cover,review}):await uploadPodcast({...common,stagedAudio:staged!,cover:cover!});stagedRef.current=null;setStaged(null);
      if('cleanupComplete' in result&&!result.cleanupComplete){setCommitted(true);setSubmitError(fa?'ویرایش منتشر شد ولی پاک‌سازی بعضی فایل‌های قبلی کامل نشد؛ journal حذف را بررسی کن.':'Edit published, but old media cleanup was incomplete; inspect the deletion journal.');setOutcome('success');return;}
      if(edit){showToast(result.status==='published'?{fa:'ویرایش منتشر شد.',en:'Edit published.'}:{fa:'ویرایش برای بررسی ارسال شد.',en:'Edit submitted for review.'},'success');guardedPush(router,review?'/admin/podcasts/queue':'/admin/podcasts/mine');router.refresh();return;}
      setOutcome('success');showToast(result.status==='published'?{fa:'پادکست منتشر شد.',en:'Podcast published.'}:{fa:'پادکست برای بررسی ارسال شد.',en:'Podcast submitted for review.'},'success');
      if(owner)guardedPush(router,'/admin/podcasts/mine');else {setAudio(null);setCover(null);clearCoverPreview();setFileRevision(v=>v+1);setTitle('');setDescription('');setTags([]);setRelated([]);onSubmitted();}
    } catch (error) {if(!(error instanceof EditRateLimitError)){if(audioInput.current)audioInput.current.value='';if(stagedRef.current)void discardPodcastAudio(stagedRef.current).catch(()=>{});stagedRef.current=null;setStaged(null)}setOutcome('error');setSubmitError(error instanceof EditRateLimitError||edit?editErrorMessage(error,fa):(fa?'ثبت ناموفق بود یا پاسخ سرور دریافت نشد. ابتدا فهرست پادکست‌ها را بررسی کن؛ سپس برای تلاش دوباره فایل صوتی را انتخاب کن.':'Submission failed or the response was lost. Check the podcast list, then select the audio again before retrying.'));}
    finally {uploadLock.current=false;setBusy(false)}
  }
  return <div className="podcast-upload-form">
    <fieldset className="podcast-upload-fields" disabled={busy||committed} aria-busy={busy}>
    <div className="podcast-upload-files">
      <section className="podcast-upload-box" aria-labelledby="podcast-audio-label">
        <div className="podcast-upload-box__heading"><span className="podcast-upload-icon" aria-hidden="true">♫</span><div><h3 id="podcast-audio-label">{fa?'فایل صوتی':'Audio file'}</h3><p>{edit?(fa?'برای حفظ صوت فعلی، فایل جدید انتخاب نکن.':'Leave empty to keep the current audio.'):(fa?'فایل اصلی پادکست را انتخاب کن.':'Choose the podcast audio file.')}</p></div></div>
        <label className="podcast-file-picker"><input ref={audioInput} key={`audio-${fileRevision}`} type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" onChange={event=>selectFile(event,'audio')} aria-describedby="podcast-audio-hint podcast-audio-error" /><span>{audio?(fa?'تغییر فایل صوتی':'Change audio file'):(fa?'انتخاب فایل صوتی':'Choose audio file')}</span></label>
        <p id="podcast-audio-hint" className="podcast-upload-hint">MP3, M4A · {fa?'حداکثر ۱۰۰ مگابایت':'Maximum 100 MiB'}</p>
        {audio&&<p className="podcast-file-name" dir="auto"><bdi>{audio.name}</bdi> <small>· {sizeText(audio.size,fa)}</small> <button type="button" className="podcast-file-remove" onClick={removeSelectedAudio}>{fa?'حذف فایل صوتی':'Remove audio file'}</button></p>}
        <p id="podcast-audio-error" className="podcast-input-error" role="alert">{audioError}</p>
        <div ref={progressRef} className="podcast-progress"><div><span>{uploaded&&staging?(fa?'ارسال کامل شد؛ در حال پردازش سرور':'Upload complete; processing on server'):(fa?'پیشرفت ارسال فایل صوتی':'Audio upload progress')}</span><strong>{staging?(progress===null?(fa?'در حال آماده‌سازی یا ارسال…':'Preparing or uploading…'):`${progress}%`):outcome==='success'?(fa?'ارسال موفق':'Sent successfully'):outcome==='error'?(fa?'ارسال ناموفق یا نامشخص':'Failed or uncertain'):(fa?'هنوز شروع نشده':'Not started')}</strong></div><progress max={100} value={staging?(progress??undefined):outcome==='success'?100:outcome==='error'?(progress??0):0} aria-label={fa?'پیشرفت ارسال فایل صوتی':'Audio upload progress'} /></div>
      </section>
      <section className="podcast-upload-box podcast-upload-box--cover" aria-labelledby="podcast-cover-label">
        <div className="podcast-upload-box__heading"><span className="podcast-upload-icon podcast-upload-cover-preview" aria-hidden="true">{(cover&&coverPreview)||edit?
          // Blob URLs are local previews, not optimizable network images.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverPreview??(review?`/api/v1/admin/podcasts/detail/${encodeURIComponent(edit!.id)}/media/cover?working=1`:`/api/v1/podcasts/${encodeURIComponent(edit!.id)}/cover`)} alt="" />:'▧'}</span><div><h3 id="podcast-cover-label">{fa?'کاور پادکست':'Podcast cover'}</h3><p>{edit?(fa?'برای حفظ کاور فعلی، تصویر جدید انتخاب نکن.':'Leave empty to keep the current cover.'):(fa?'یک تصویر برای کاور انتخاب کن.':'Choose an image for your cover.')}</p></div></div>
        <label className="podcast-file-picker"><input ref={coverInput} key={`cover-${fileRevision}`} type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>selectFile(event,'cover')} aria-describedby="podcast-cover-hint podcast-cover-error" /><span>{cover?(fa?'تغییر تصویر کاور':'Change cover image'):(fa?'انتخاب تصویر کاور':'Choose cover image')}</span></label>
        <p id="podcast-cover-hint" className="podcast-upload-hint">JPG, PNG, WebP · {fa?'حداکثر ۱۰ مگابایت':'Maximum 10 MiB'}</p>
        {cover&&<p className="podcast-file-name" dir="auto"><bdi>{cover.name}</bdi> <small>· {sizeText(cover.size,fa)}</small> <button type="button" className="podcast-file-remove" onClick={removeSelectedCover}>{fa?'حذف تصویر کاور':'Remove cover image'}</button></p>}
        <p id="podcast-cover-error" className="podcast-input-error" role="alert">{coverError}</p>
      </section>
    </div>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'اطلاعات پادکست':'Podcast details'}</h3><p>{fa?'عنوان و توضیحاتی بنویس که به شنونده در شناخت پادکست کمک کند.':'Add a title and description for listeners.'}</p></div>
      <label className="podcast-field"><span>{fa?'عنوان پادکست':'Podcast title'}</span><input type="text" required maxLength={TITLE_LIMIT} value={title} aria-invalid={title.length>TITLE_LIMIT} aria-describedby="podcast-title-limit" onChange={event=>{const next=event.target.value;if(next.length<=TITLE_LIMIT||next.length<title.length)setTitle(next)}} placeholder={fa?'عنوان پادکست را بنویس':'Enter a title'} /><small id="podcast-title-limit" className={title.length>TITLE_LIMIT?'podcast-input-error':'podcast-title-hint'}>{title.length>TITLE_LIMIT?(fa?'عنوان قبلی بیشتر از ۱۰۰ نویسه است؛ برای ثبت ویرایش آن را کوتاه کن.':'The existing title exceeds 100 characters; shorten it before saving.'):(fa?'حداکثر ۱۰۰ نویسه':'Maximum 100 characters')} · <bdi dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(title.length)} / {fa?'۱۰۰':'100'}</bdi></small></label>
      <label className="podcast-field"><span>{fa?'توضیحات':'Description'}</span><textarea required value={description} onChange={event=>setDescription(event.target.value)} maxLength={1000} rows={5} aria-invalid={description.length>1000} aria-describedby="podcast-description-limit" placeholder={fa?'درباره موضوع، محتوای پادکست و آنچه شنونده می‌شنود بنویس…':'Describe the topic and what listeners can expect…'} /><small id="podcast-description-limit" className={description.length>1000?'podcast-input-error':'podcast-title-hint'}>{fa?'حداکثر ۱۰۰۰ نویسه':'Maximum 1000 characters'} · <bdi dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(description.length)} / {fa?'۱٬۰۰۰':'1,000'}</bdi></small></label>
    </section>
    <section className="podcast-form-section"><div className="podcast-form-heading"><h3>{fa?'تگ‌ها':'Tags'}</h3><p>{fa?'# به ابتدای تگ اضافه می‌شود؛ فاصلهٔ بین کلمات به _ تبدیل می‌شود.':'A # is added automatically; spaces between words become underscores.'}</p></div>
      <div className="podcast-tag-entry"><input type="text" value={tagInput} maxLength={81} onChange={event=>{setTagInput((event.nativeEvent as InputEvent).isComposing?event.target.value:normalizeTag(event.target.value));setTagError('')}} onCompositionEnd={event=>setTagInput(normalizeTag(event.currentTarget.value))} onKeyDown={tagKeyDown} placeholder={fa?'مثلاً #برنامه_نویسی':'For example #technology'} aria-label={fa?'تگ جدید':'New tag'} aria-invalid={!!tagError} aria-describedby="podcast-tag-error" /><button type="button" onClick={addTag}>{fa?'افزودن':'Add'}</button></div>
      <p id="podcast-tag-error" className="podcast-input-error" role="alert">{tagError}</p>
      {tags.length>0&&<div className="podcast-tag-list" aria-label={fa?'تگ‌های افزوده‌شده':'Added tags'}>{tags.map(tag=><span className="podcast-tag" key={tag} onDoubleClick={()=>removeTag(tag)}><bdi>{tag}</bdi><button type="button" aria-label={fa?`حذف تگ ${tag}`:`Remove tag ${tag}`} onClick={event=>{event.stopPropagation();removeTag(tag)}}>×</button></span>)}</div>}
    </section>
    <section className="podcast-form-section podcast-related"><div className="podcast-form-heading"><h3>{fa?'پادکست‌های مرتبط':'Related podcasts'}</h3><p>{fa?'حداکثر چهار پادکست منتشرشده را انتخاب کن.':'Select up to four published podcasts.'}</p></div>
      <button type="button" className="podcast-related-trigger" onClick={()=>setPickerOpen(true)}><span>{fa?'انتخاب پادکست‌های مرتبط':'Choose related podcasts'}</span><strong>{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(related.length)} / {fa?'۴':'4'}</strong></button>
      {related.length>0&&<div className="podcast-related-selected">{related.map(item=><span className="podcast-tag" key={item.id}><bdi>{item.title}</bdi><button type="button" aria-label={fa?`حذف ${item.title}`:`Remove ${item.title}`} onClick={()=>setRelated(old=>old.filter(entry=>entry.id!==item.id))}>×</button></span>)}</div>}
    </section>
    {pickerOpen&&<RelatedPodcastPicker excludeId={edit?.id} selected={related} onCancel={()=>setPickerOpen(false)} onSave={items=>{setRelated(items);setPickerOpen(false)}} />}
    {submitError&&<p className="podcast-input-error" role="alert">{submitError}</p>}
    <div className="podcast-form-footer"><p>{tagInput.trim()?(fa?'تگ نوشته‌شده را اضافه یا پاک کن.':'Add or clear the unfinished tag.'):(edit?(fa?'برای حفظ صوت و کاور فعلی فایل جدیدی انتخاب نکن.':'Leave audio and cover unchanged to keep the current files.'):(fa?'فایل صوتی، کاور، عنوان، توضیحات و حداقل یک تگ الزامی است؛ پادکست‌های مرتبط اختیاری‌اند.':'Audio, cover, title, description and at least one tag are required; related podcasts are optional.'))}</p><button type="button" disabled={busy||!valid} onClick={()=>{if(valid)setConfirm(true)}}>{owner?(fa?'تأیید و انتشار':'Confirm and publish'):(fa?'ارسال برای بررسی':'Submit for review')}</button></div>
    </fieldset>
    {confirm&&<PodcastSubmitDialog owner={owner} editing={!!edit} onCancel={()=>setConfirm(false)} onConfirm={()=>void submit()} />}
  </div>;
}
