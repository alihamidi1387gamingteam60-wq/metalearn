/** Normalize the hashtag marker before validation and duplicate detection. */
export function ensureTagPrefix(value:string):string {
  return value?`#${value.replace(/^#+/u,'')}`:value;
}
