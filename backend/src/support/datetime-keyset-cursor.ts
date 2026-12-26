/** Database DATETIME is kept as text to avoid driver/time-zone and millisecond precision changes. */
const pattern=/^([1-9]\d{3}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{6})~([0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
export function parseDatetimeKeysetCursor(value:string):{createdAt:string;id:string}|null {
  const match=pattern.exec(value);if(!match)return null;
  const date=new Date(`${match[1].slice(0,19).replace(' ','T')}Z`);
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,19)!==match[1].slice(0,19).replace(' ','T'))return null;
  return {createdAt:match[1],id:match[2]};
}
