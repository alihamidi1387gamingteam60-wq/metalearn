/**
 * Versioned storage for a working revision's proposed slug. Legacy revisions store
 * the editor document directly. Published article slugs remain in articles.slug.
 * Callers must still validate the editor document with the article validator and
 * apply a proposed slug only in the publication transaction.
 */
const MAX_CONTENT_LENGTH=1024*1024;
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/;
const isObject=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const validSlug=(value:unknown):value is string=>typeof value==='string'&&(value===''||(value.length<=100&&slugPattern.test(value)));

export type ArticleRevisionContent={content:Record<string,unknown>;proposedSlug:string|null};

export function parseArticleRevisionContent(raw:string):ArticleRevisionContent {
 if(typeof raw!=='string'||raw.length>MAX_CONTENT_LENGTH)throw new Error('Invalid revision content');
 const value:unknown=JSON.parse(raw);
 if(!isObject(value))throw new Error('Invalid revision content');
 if(value.type==='doc')return {content:value,proposedSlug:null};
 if(value.format!=='article-edit'||value.version!==1||Object.keys(value).some(key=>!['format','version','slug','content'].includes(key))||!validSlug(value.slug)||!isObject(value.content)||value.content.type!=='doc')throw new Error('Invalid revision content');
 return {content:value.content,proposedSlug:value.slug};
}

export function serializeArticleEditContent(content:Record<string,unknown>,slug:string):string {
 if(!isObject(content)||content.type!=='doc'||!validSlug(slug))throw new Error('Invalid revision content');
 const encoded=JSON.stringify({format:'article-edit',version:1,slug,content});
 if(encoded.length>MAX_CONTENT_LENGTH)throw new Error('Invalid revision content');
 return encoded;
}
