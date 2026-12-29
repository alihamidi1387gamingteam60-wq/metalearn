'use client';
import {useEditorState,type Editor} from '@tiptap/react';
import {ArticleEditorIcon,type ArticleEditorIconName} from './ArticleEditorIcons';

const languages=[['plaintext','Plain text'],['javascript','JavaScript'],['typescript','TypeScript'],['python','Python'],['css','CSS'],['xml','HTML / XML'],['json','JSON'],['bash','Bash'],['sql','SQL']];
const textColors=[['#ef4444','قرمز','Red'],['#f97316','نارنجی','Orange'],['#eab308','زرد','Yellow'],['#22c55e','سبز','Green'],['#06b6d4','فیروزه‌ای','Cyan'],['#3b82f6','آبی','Blue'],['#a855f7','بنفش','Purple'],['#ec4899','صورتی','Pink'],['#6b7280','خاکستری','Gray']];
const highlightColors=[['#fef08a','زرد','Yellow'],['#fed7aa','نارنجی','Orange'],['#fecaca','قرمز','Red'],['#fbcfe8','صورتی','Pink'],['#ddd6fe','بنفش','Purple'],['#bfdbfe','آبی','Blue'],['#bbf7d0','سبز','Green']];
type Tool={icon:ArticleEditorIconName;fa:string;en:string;pressed?:boolean;disabled?:boolean;run:()=>void};
export function ArticleEditorToolbar({editor,fa,onImage}:{editor:Editor;fa:boolean;onImage:()=>void}) {
 const selected=useEditorState({editor,selector:({editor:e})=>({
  bold:e.isActive('bold'),italic:e.isActive('italic'),strike:e.isActive('strike'),underline:e.isActive('underline'),
  heading:([1,2,3,4,5,6] as const).find(level=>e.isActive('heading',{level}))||0,bullet:e.isActive('bulletList'),ordered:e.isActive('orderedList'),tasks:e.isActive('taskList'),quote:e.isActive('blockquote'),code:e.isActive('codeBlock'),table:e.isActive('table'),
  alignLeft:e.isActive({textAlign:'left'}),alignCenter:e.isActive({textAlign:'center'}),alignRight:e.isActive({textAlign:'right'})||(!e.isActive({textAlign:'left'})&&!e.isActive({textAlign:'center'})&&!e.isActive({textAlign:'justify'})),
  color:String(e.getAttributes('textStyle').color||''),highlight:String(e.getAttributes('highlight').color||''),
  image:e.isActive('image'),imageSrc:String(e.getAttributes('image').src||''),imageAlt:String(e.getAttributes('image').alt||''),
  language:String(e.getAttributes('codeBlock').language||'plaintext'),undo:e.can().chain().focus().undo().run(),redo:e.can().chain().focus().redo().run()
 })});
 const groups:Tool[][]=[
  [
   {icon:'undo',fa:'بازگشت',en:'Undo',disabled:!selected.undo,run:()=>editor.chain().focus().undo().run()},
   {icon:'redo',fa:'تکرار',en:'Redo',disabled:!selected.redo,run:()=>editor.chain().focus().redo().run()}
  ],[
   {icon:'bold',fa:'درشت',en:'Bold',pressed:selected.bold,run:()=>editor.chain().focus().toggleBold().run()},
   {icon:'italic',fa:'مورب',en:'Italic',pressed:selected.italic,run:()=>editor.chain().focus().toggleItalic().run()},
   {icon:'underline',fa:'زیرخط',en:'Underline',pressed:selected.underline,run:()=>editor.chain().focus().toggleUnderline().run()},
   {icon:'strike',fa:'خط‌خورده',en:'Strike',pressed:selected.strike,run:()=>editor.chain().focus().toggleStrike().run()}
  ],[
   {icon:'left',fa:'چپ‌چین',en:'Align left',pressed:selected.alignLeft,run:()=>editor.chain().focus().setTextAlign('left').run()},
   {icon:'center',fa:'وسط‌چین',en:'Align center',pressed:selected.alignCenter,run:()=>editor.chain().focus().setTextAlign('center').run()},
   {icon:'right',fa:'راست‌چین',en:'Align right',pressed:selected.alignRight,run:()=>editor.chain().focus().setTextAlign('right').run()}
  ],[
   {icon:'bullet',fa:'فهرست',en:'Bullet list',pressed:selected.bullet,run:()=>editor.chain().focus().toggleBulletList().run()},
   {icon:'ordered',fa:'شماره‌دار',en:'Numbered list',pressed:selected.ordered,run:()=>editor.chain().focus().toggleOrderedList().run()},
   {icon:'tasks',fa:'چک‌لیست',en:'Task list',pressed:selected.tasks,run:()=>editor.chain().focus().toggleTaskList().run()},
   {icon:'quote',fa:'نقل‌قول',en:'Quote',pressed:selected.quote,run:()=>editor.chain().focus().toggleBlockquote().run()}
  ],[
   {icon:'code',fa:'بلوک کد',en:'Code block',pressed:selected.code,run:()=>editor.chain().focus().toggleCodeBlock().run()},
   {icon:'table',fa:'درج جدول',en:'Insert table',disabled:selected.table,run:()=>editor.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},
   {icon:'image',fa:'درج تصویر آزمایشی',en:'Insert temporary image',run:onImage}
  ]
 ];
 const tableTools:Tool[]=[
  {icon:'row-add',fa:'افزودن سطر',en:'Add row',run:()=>editor.chain().focus().addRowAfter().run()},
  {icon:'col-add',fa:'افزودن ستون',en:'Add column',run:()=>editor.chain().focus().addColumnAfter().run()},
  {icon:'row-delete',fa:'حذف سطر',en:'Delete row',run:()=>editor.chain().focus().deleteRow().run()},
  {icon:'col-delete',fa:'حذف ستون',en:'Delete column',run:()=>editor.chain().focus().deleteColumn().run()},
  {icon:'table-delete',fa:'حذف جدول',en:'Delete table',run:()=>editor.chain().focus().deleteTable().run()}
 ];
 function renderTool(item:Tool){const label=fa?item.fa:item.en;return <button key={item.icon} type="button" title={label} aria-label={label} aria-pressed={item.pressed} disabled={item.disabled} onMouseDown={event=>event.preventDefault()} onClick={item.run}><ArticleEditorIcon name={item.icon}/></button>}
 return <div className="article-editor__toolbar" role="toolbar" aria-label={fa?'ابزارهای ویرایش مقاله':'Article editing tools'} dir="ltr">
  {groups.map((group,index)=><div className="article-editor__tool-group" key={index}>{group.map(renderTool)}{index===1&&<><button type="button" aria-label={fa?'پاراگراف معمولی':'Normal paragraph'} title={fa?'پاراگراف معمولی':'Normal paragraph'} aria-pressed={selected.heading===0} onMouseDown={event=>event.preventDefault()} onClick={()=>editor.chain().focus().setParagraph().run()}><ArticleEditorIcon name="paragraph"/></button><label className="article-editor__color" title={fa?'رنگ متن':'Text color'}><span aria-hidden="true" className="article-editor__color-symbol">A</span><select aria-label={fa?'رنگ متن':'Text color'} value={textColors.some(c=>c[0]===selected.color)?selected.color:''} onChange={event=>{const value=event.target.value;if(value)editor.chain().focus().setColor(value).run();else editor.chain().focus().unsetColor().run()}}><option value="">{fa?'رنگ متن':'Text color'}</option>{textColors.map(([value,f,e])=><option key={value} value={value}>{fa?f:e}</option>)}</select></label><label className="article-editor__color" title={fa?'هایلایت':'Highlight'}><span aria-hidden="true" className="article-editor__highlight-symbol">▰</span><select aria-label={fa?'رنگ هایلایت':'Highlight color'} value={highlightColors.some(c=>c[0]===selected.highlight)?selected.highlight:''} onChange={event=>{const value=event.target.value;if(value)editor.chain().focus().setHighlight({color:value}).run();else editor.chain().focus().unsetHighlight().run()}}><option value="">{fa?'بدون هایلایت':'No highlight'}</option>{highlightColors.map(([value,f,e])=><option key={value} value={value}>{fa?f:e}</option>)}</select></label><select className="article-editor__heading" aria-label={fa?'سبک پاراگراف':'Paragraph style'} value={selected.heading} onChange={event=>{const level=Number(event.target.value) as 0|1|2|3|4|5|6;if(level===0)editor.chain().focus().setParagraph().run();else editor.chain().focus().setHeading({level}).run()}}><option value={0} hidden disabled>—</option>{([1,2,3,4,5,6] as const).map(level=><option key={level} value={level}>{`H${level}`}</option>)}</select></>}</div>)}
  {selected.code&&<label className="article-editor__language"><span>Code</span><select aria-label={fa?'زبان کد':'Code language'} value={selected.language} onChange={event=>editor.chain().focus().updateAttributes('codeBlock',{language:event.target.value}).run()}>{languages.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
  {selected.image&&<label className="article-editor__image-alt"><span>Alt</span><input key={selected.imageSrc} maxLength={500} defaultValue={selected.imageAlt} aria-label={fa?'متن جایگزین تصویر':'Image alternative text'} placeholder="Image description" onBlur={event=>editor.commands.updateAttributes('image',{alt:event.currentTarget.value})}/></label>}
  {selected.table&&<div className="article-editor__tool-group article-editor__table-tools" role="group" aria-label={fa?'ابزار جدول':'Table tools'}>{tableTools.map(renderTool)}</div>}
 </div>;
}
