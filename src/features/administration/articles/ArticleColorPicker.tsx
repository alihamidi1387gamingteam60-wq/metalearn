'use client';
import {useId,useRef,useState} from 'react';
import * as Popover from '@radix-ui/react-popover';
import {HexColorPicker} from 'react-colorful';
import type {Editor} from '@tiptap/react';
import {normalizeArticleColor} from './ArticleColorMarks';

type Kind='text'|'highlight';
const theme=['#111827','#ffffff','#64748b','#d1d5db','#1d4ed8','#0891b2','#15803d','#a16207','#c2410c','#b91c1c',
 '#6b7280','#f3f4f6','#cbd5e1','#94a3b8','#93c5fd','#a5f3fc','#bbf7d0','#fef08a','#fed7aa','#fecaca'];
const highlight=['#fef08a','#bbf7d0','#a5f3fc','#bfdbfe','#ddd6fe','#fbcfe8','#fecaca','#fed7aa','#e5e7eb','#86efac', '#111827'];
function PickerIcon({kind}:{kind:Kind}) {return kind==='text'?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17 10 4h2l5 13M7 13h8"/></svg>:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 17 3-5 6-7 5 4-6 7-5 2-3-1zm4-6 5 4M15 4l2-2 5 4-2 2"/></svg>}
export function ArticleColorPicker({editor,kind,fa,current}:{editor:Editor;kind:Kind;fa:boolean;current:string}) {
 const [open,setOpen]=useState(false),[custom,setCustom]=useState(false),[last,setLast]=useState(kind==='text'?'#ef4444':'#fef08a'),[draft,setDraft]=useState(last),[hexText,setHexText]=useState(last);
 const applied=useRef(false);
 const title=kind==='text'?(fa?'رنگ متن':'Text color'):(fa?'رنگ هایلایت':'Highlight color');
 const reset=kind==='text'?(fa?'رنگ پیش‌فرض':'Automatic color'):(fa?'بدون هایلایت':'No highlight');
 const mark=kind==='text'?'textStyle':'highlight',selected=normalizeArticleColor(current),id=useId();
 function apply(color:string|null){
  applied.current=true;
  if(color){const safe=normalizeArticleColor(color);if(!safe)return;setLast(safe);editor.chain().focus().setMark(mark,{color:safe}).run()}
  else editor.chain().focus().unsetMark(mark).run();
  setOpen(false);setCustom(false);
 }
 return <div className="article-color-control" role="group" aria-label={title}>
  <button type="button" className="article-color-control__apply" title={title} aria-label={title} onMouseDown={event=>event.preventDefault()} onClick={()=>apply(last)}>
   <PickerIcon kind={kind}/><span className="article-color-control__indicator" style={{backgroundColor:last}}/>
  </button>
  <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next){applied.current=false;setDraft(selected??last);setHexText(selected??last);setCustom(false)}}}>
   <Popover.Trigger asChild><button type="button" className="article-color-control__toggle" aria-label={fa?`انتخاب ${title}`:`Choose ${title.toLowerCase()}`} title={fa?`انتخاب ${title}`:`Choose ${title.toLowerCase()}`}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4 3 3 3-3"/></svg></button></Popover.Trigger>
   <Popover.Portal><Popover.Content className="article-color-popover" sideOffset={8} align="start" collisionPadding={12} aria-label={title} dir={fa?'rtl':'ltr'} onCloseAutoFocus={event=>{if(applied.current)event.preventDefault()}}>
    <div className="article-color-popover__heading">{title}</div>
    <button type="button" className="article-color-popover__reset" onClick={()=>apply(null)}><span aria-hidden="true">×</span>{reset}</button>
    <div className="article-color-popover__label">{fa?'رنگ‌های پیشنهادی':'Suggested colors'}</div>
    <div className="article-color-popover__swatches" role="group" aria-label={fa?'رنگ‌های پیشنهادی':'Suggested colors'}>
     {(kind==='text'?theme:highlight).map(color=><button type="button" key={color} className="article-color-popover__swatch" aria-label={`${title} ${color.toUpperCase()}`} aria-pressed={selected===color} title={color.toUpperCase()} onClick={()=>apply(color)}><span style={{backgroundColor:color}}/></button>)}
    </div>
    <button type="button" className="article-color-popover__more" aria-expanded={custom} aria-controls={id} onClick={()=>setCustom(value=>!value)}>{fa?'رنگ دلخواه…':'More colors…'}</button>
    {custom&&<div id={id} className="article-color-popover__custom"><HexColorPicker color={draft} onChange={color=>{setDraft(color);setHexText(color)}}/><div className="article-color-popover__custom-row"><label htmlFor={`${id}-hex`}>HEX</label><input id={`${id}-hex`} value={hexText} maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={!normalizeArticleColor(hexText)} aria-label={fa?'کد رنگ':'Hex color'} onChange={event=>{const value=event.target.value;setHexText(value);const color=normalizeArticleColor(value);if(color)setDraft(color)}}/><button type="button" disabled={!normalizeArticleColor(hexText)} onClick={()=>apply(normalizeArticleColor(hexText))}>{fa?'اعمال':'Apply'}</button></div></div>}
   </Popover.Content></Popover.Portal>
  </Popover.Root>
 </div>;
}
