import {Mark} from '@tiptap/core';

/** Keep the existing Tiptap JSON mark names while permitting only six-digit CSS colors. */
export function normalizeArticleColor(value:unknown):string|null {
 if(typeof value!=='string')return null;
 const hex=value.trim().toLowerCase();
 if(/^#[0-9a-f]{6}$/.test(hex))return hex;
 if(/^#[0-9a-f]{3}$/.test(hex))return '#'+[...hex.slice(1)].map(char=>char+char).join('');
 const rgb=/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(hex);
 if(rgb){const values=rgb.slice(1).map(Number);if(values.every(n=>n<=255))return '#'+values.map(n=>n.toString(16).padStart(2,'0')).join('')}
 return null;
}
function contrastColor(color:string):string {
 const values=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);
 return (0.2126*values[0]+0.7152*values[1]+0.0722*values[2])>0.179?'#000000':'#ffffff';
}
export const ArticleTextColor=Mark.create({
 name:'textStyle',priority:101,
 addAttributes(){return {color:{default:null,parseHTML:element=>normalizeArticleColor(element.style.color),renderHTML:attrs=>{const color=normalizeArticleColor(attrs.color);return color?{style:`color: ${color}`}:{}}}}},
 parseHTML(){return [{tag:'span[style]',getAttrs:element=>normalizeArticleColor((element as HTMLElement).style.color)?{}:false}]},
 renderHTML({HTMLAttributes}){return ['span',HTMLAttributes,0]}
});
export const ArticleHighlight=Mark.create({
 name:'highlight',priority:102,
 addAttributes(){return {color:{default:null,parseHTML:element=>normalizeArticleColor(element.getAttribute('data-color')||element.style.backgroundColor),renderHTML:attrs=>{const color=normalizeArticleColor(attrs.color);return color?{'data-color':color,style:`background-color: ${color}; color: ${contrastColor(color)}`}:{}}}}},
 parseHTML(){return [{tag:'mark'}]},
 renderHTML({HTMLAttributes}){return ['mark',HTMLAttributes,0]}
});
