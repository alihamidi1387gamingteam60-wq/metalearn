/** Policy contract only for article mutations. Existing read routes do not use these functions.
 * Future transactional services
 * must revalidate active session, role and grants and lock the target before use. */
export type ArticleActor = {userId:string; role:'owner'|'admin'; permissions:ReadonlySet<string>};
export type ArticleTarget = {authorId:string; hasPendingRevision:boolean};
const hasArticleAccess=(actor:ArticleActor)=>actor.role==='owner'||(actor.role==='admin'&&['articles:update','articles:approve','articles:edit-others','articles:delete'].some(permission=>actor.permissions.has(permission)));
export function canRequestArticleEdit(actor:ArticleActor, target:ArticleTarget):boolean {
  if (target.hasPendingRevision) return false;
  return hasArticleAccess(actor) && (actor.role === 'owner' || actor.userId === target.authorId || actor.permissions.has('articles:edit-others'));
}
export function canPublishArticleEditDirectly(actor:ArticleActor):boolean { return actor.role === 'owner'; }
export function canReviewArticle(actor:ArticleActor, target:ArticleTarget & {submitterId:string}):boolean {
  return target.hasPendingRevision && actor.userId !== target.authorId && actor.userId !== target.submitterId && (actor.role === 'owner' || (actor.role === 'admin' && actor.permissions.has('articles:approve')));
}
export function canDeletePublishedArticle(actor:ArticleActor, target:{authorId:string; published:boolean}):boolean {
  return target.published && hasArticleAccess(actor) && (actor.role === 'owner' || (actor.role === 'admin' && (actor.userId === target.authorId || actor.permissions.has('articles:delete'))));
}
export function articleCommentScope(actor:ArticleActor):'all'|'own'|'none' {
  if (actor.role === 'owner' || (actor.role === 'admin' && actor.permissions.has('comments:articles:moderate'))) return 'all';
  return actor.role === 'admin' && actor.permissions.has('articles:update') ? 'own' : 'none';
}
export function canModerateArticleComment(actor:ArticleActor, target:{articleAuthorId:string; commentAuthorId:string}, action:'approve'|'reply'|'reject'|'edit'|'delete'):boolean {
  const scope=articleCommentScope(actor);
  if (scope === 'none' || (scope === 'own' && actor.userId !== target.articleAuthorId)) return false;
  return !((action === 'approve' || action === 'reply') && actor.userId === target.commentAuthorId);
}
