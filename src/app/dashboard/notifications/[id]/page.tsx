import {NotificationDetailPage} from '@/features/notifications/NotificationDetailPage';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <NotificationDetailPage id={id} />}
