import {DashboardIcon,type DashboardIconName} from '@/features/dashboard/dashboard-icons';

/** Shared illustrated empty and recoverable error states for administrative content. */
export function AdminContentEmpty({icon,title,description,onRetry,retryLabel}:{icon:DashboardIconName;title:string;description:string;onRetry?:()=>void;retryLabel?:string}){
 return <div className="admin-content-empty" role={onRetry?'alert':undefined}><span className="admin-content-empty__icon" aria-hidden="true"><DashboardIcon name={icon}/></span><strong>{title}</strong><p>{description}</p>{onRetry&&<button type="button" onClick={onRetry}>{retryLabel??'Retry'}</button>}</div>;
}
