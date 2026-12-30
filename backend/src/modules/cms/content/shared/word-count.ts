/** Count whitespace-delimited words, including Persian text with zero-width joiners. */
export function countWords(value:string):number {return value.match(/\S+/gu)?.length??0}
