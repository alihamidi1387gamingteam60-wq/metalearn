import {labelPermission} from '@/features/administration/permission-labels';

/** Translate only the structured, server-authored grant message, including old notices. */
export function formatPermissionMessage(audience:string|undefined,title:string|null,message:string,fa:boolean):string {
 if(!fa||audience!=='targeted'||title!=='مجوز جدید')return message;
 const lines=message.split('\n');
 if(lines[0]!=='مجوزهای زیر به حساب شما اضافه شد:'||lines.length<2||lines.slice(1).some(line=>!/^• [a-z]+(?:-[a-z]+)*(?::[a-z]+(?:-[a-z]+)*)+$/.test(line)))return message;
 return [lines[0],...lines.slice(1).map(line=>`• ${labelPermission(line.slice(2))}`)].join('\n');
}
