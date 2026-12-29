/** Add the hashtag marker only when a nonempty normalized tag does not already have one. */
export function ensureTagPrefix(value:string):string {
  return value&&!value.startsWith('#')?`#${value}`:value;
}
