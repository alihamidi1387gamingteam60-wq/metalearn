import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AdminWorkspace } from '@/features/administration/AdminWorkspace';
import { AdminGate } from '@/features/administration/AdminGate';

export const metadata: Metadata = { title: 'پنل مدیریت | MetaLearn', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<{ status?: string | string[]; scope?: string | string[]; from?: string | string[]; view?: string | string[] }> }) {
  const { section = [] } = await params;
  const query=await searchParams;
  const commentStatus = query.status === 'pending' ? 'pending' : 'approved';
  const commentMine = query.scope === 'own' && commentStatus === 'approved';
  const validAccountDetail = section.length === 2 && ['users', 'admins', 'audit'].includes(section[0]) && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[1]);
  const commentDetail = section.length === 2 && section[0] === 'comments' && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[1]);
  const notificationDetail = section.length === 2 && section[0] === 'notifications' && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[1]);
  const podcastDetail = section.length===3 && section[0]==='podcasts' && ['detail','edit'].includes(section[1]) && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[2]);
  const validPodcastSection = podcastDetail || section[0] === 'podcasts' && (section.length === 1 || (section.length === 2 && ['upload','queue','all','mine'].includes(section[1])));
  const articleDetail=section.length===3&&section[0]==='articles'&&['detail','edit'].includes(section[1])&&/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[2]);
  const validArticleSection = articleDetail || section[0] === 'articles' && (section.length === 1 || (section.length === 2 && ['upload','queue','all','mine'].includes(section[1])));
  if ((!validArticleSection && !validAccountDetail && !validPodcastSection && !notificationDetail && !commentDetail && section.length > 1) || (section.length && !['users', 'admins', 'candidates', 'audit', 'podcasts', 'articles', 'notifications', 'comments'].includes(section[0]))) notFound();
  const tab = (section[0] ?? 'users') as 'users' | 'admins' | 'candidates' | 'audit' | 'podcasts' | 'articles' | 'notifications' | 'comments';
  const origin = new URL(process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new Error('Invalid backend origin');
  const jar = await cookies();
  const cookie = ['metalearn-access', '__Host-metalearn-access'].flatMap(name => {
    const value = jar.get(name)?.value;
    return value ? [`${name}=${encodeURIComponent(value)}`] : [];
  }).join('; ');
  let status: number;
  let staffPermissions: string[] | null = null;
  try {
    const response = await fetch(new URL('/api/v1/access/catalog', origin), { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(5000), redirect: 'error' });
    status = [200, 401, 403].includes(response.status) ? response.status : 503;
    if (status === 403) {
      const staff = await fetch(new URL('/api/v1/access/me', origin), { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(5000), redirect: 'error' });
      if (staff.ok) {
        const body: unknown = await staff.json();
        const data = (body as {data?:{roles?:unknown;adminPermissions?:unknown}} | null)?.data;
        if (Array.isArray(data?.roles) && data.roles.includes('admin') && Array.isArray(data.adminPermissions) && data.adminPermissions.every(p => typeof p === 'string')) {
          staffPermissions=data.adminPermissions;
          status=200;
        }
      } else if (staff.status===401) status=401;
      else if (staff.status!==403) status=503;
    }
  } catch { status = 503; }
  if (status !== 200) return <AdminGate status={status} />;
  if (staffPermissions) {
    const hasArticleAccess = ['articles:update','articles:approve','articles:edit-others','articles:delete'].some(permission=>staffPermissions.includes(permission));
    const podcastEdit = podcastDetail && section[1] === 'edit';
    const podcastGrant = section[1] === 'queue' ? 'podcasts:approve' : 'podcasts:update';
    const allowed = (tab === 'comments' && (staffPermissions.includes('comments:podcasts:moderate') || staffPermissions.includes('podcasts:update'))) || tab === 'notifications' || (tab === 'articles' && hasArticleAccess && (articleDetail ? (section[1]==='edit' ? true : query.from==='queue' ? staffPermissions.includes('articles:approve') : query.from==='my-queue' ? true : true) : section[1] === 'mine' ? true : (section[1] === 'queue' ? staffPermissions.includes('articles:approve') : section[1] === 'upload' ? staffPermissions.includes('articles:update') : ['articles:update','articles:edit-others','articles:delete'].some(p=>staffPermissions.includes(p))))) || (tab === 'podcasts' && (podcastDetail ? (podcastEdit || true) : (section[1]==='mine' || staffPermissions.includes(podcastGrant) || (section[1]!=='queue' && section[1]!=='upload' && ['podcasts:edit-others','podcasts:delete'].some(p=>staffPermissions.includes(p)))))) || (tab === 'users' && (!section.length || staffPermissions.includes('users:read'))) || (tab === 'admins' && staffPermissions.includes('admins:read')) || (tab === 'audit' && staffPermissions.includes('access-audit:read'));
    if (!allowed) return <AdminGate status={403} />;
  }
  return <AdminWorkspace articleInitialView={query.view==='pending'?'pending':'published'} articleId={articleDetail ? section[2] : undefined} articleEdit={articleDetail && section[1]==='edit'} articleSection={tab === 'articles' ? (articleDetail ? 'all' : (section[1] ?? 'all')) as 'mine'|'upload'|'queue'|'all' : undefined} commentMine={commentMine} commentStatus={commentStatus} tab={tab} commentId={commentDetail ? section[1] : undefined} notificationId={notificationDetail ? section[1] : undefined} userId={validAccountDetail ? section[1] : undefined} podcastId={podcastDetail ? section[2] : undefined} podcastEdit={podcastDetail && section[1] === 'edit'} podcastSection={tab === 'podcasts' ? (podcastDetail ? 'all' : (section[1] ?? 'all')) as 'mine'|'upload'|'queue'|'all' : undefined} staffPermissions={staffPermissions ?? undefined} />;
}
