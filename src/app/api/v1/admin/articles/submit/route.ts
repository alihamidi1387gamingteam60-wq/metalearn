import {proxyArticleUpload} from '@/features/administration/articles/server/article-upload-proxy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function POST(request:Request){return proxyArticleUpload(request,'submit')}
