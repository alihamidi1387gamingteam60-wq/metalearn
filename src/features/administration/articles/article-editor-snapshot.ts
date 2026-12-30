import type {JSONContent} from '@tiptap/core';
import type {Editor} from '@tiptap/react';
export function hasArticleContent(value:JSONContent):boolean {return !!(value.type==='image'||(value.text&&value.text.trim())||value.content?.some(hasArticleContent))}
export type ArticleEditorSnapshot={content:JSONContent;images:File[]};
/** Never send blob URLs: replace referenced editor images with bounded request-local indexes. */
export function articleEditorSnapshot(editor:Editor,files:ReadonlyMap<string,File>):ArticleEditorSnapshot {
 const images:File[]=[],indexes=new Map<string,number>();
 function copy(node:JSONContent):JSONContent {
  const result:JSONContent={...node};
  if(node.type==='image'){
   const src=node.attrs?.src;if(typeof src!=='string'||!files.has(src))throw new Error('IMAGE_UNAVAILABLE');
   let index=indexes.get(src);if(index===undefined){index=images.length;indexes.set(src,index);images.push(files.get(src)!)}
   result.attrs={...node.attrs,src:`upload:${index}`};
  }
  if(node.content)result.content=node.content.map(copy);return result;
 }
 return {content:copy(editor.getJSON()),images};
}
