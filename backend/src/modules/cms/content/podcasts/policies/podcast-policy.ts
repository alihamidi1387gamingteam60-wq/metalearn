/**
 * Rules for the future podcast service. A caller must obtain a fresh, server-verified
 * actor and grants for every request and revalidate inside each write transaction.
 * This module alone is not an authorization boundary or an API implementation.
 */
export type PodcastActor = {
  userId: string;
  role: 'owner' | 'admin';
  permissions: ReadonlySet<string>;
};
export type PodcastTarget = { authorId: string; submitterId?:string|null; state: 'draft' | 'pending' | 'changes_requested' | 'published' };

// These catalog capabilities are not enforcement until called by an authorized service.
export const PODCAST_GRANTS = {
  create: 'podcasts:update',
  review: 'podcasts:approve',
  all: 'podcasts:update',
  delete: 'podcasts:delete'
} as const;

const granted = (actor: PodcastActor, permission: string) => actor.role === 'owner' || (actor.role === 'admin' && actor.permissions.has(permission));

export function canCreatePodcast(actor: PodcastActor): boolean {
  return granted(actor, PODCAST_GRANTS.create);
}
export function canViewOwnPodcasts(actor: PodcastActor): boolean {
  return actor.role === 'owner' || actor.role === 'admin';
}
export function canViewAllPublishedPodcasts(actor: PodcastActor): boolean {
  return granted(actor, PODCAST_GRANTS.all) || granted(actor, PODCAST_GRANTS.delete) || granted(actor, 'podcasts:edit-others');
}
export function canViewReviewQueue(actor: PodcastActor): boolean {
  return granted(actor, PODCAST_GRANTS.review);
}
export function canEditPodcast(actor: PodcastActor, target: PodcastTarget): boolean {
  return target.state !== 'pending' && (actor.role === 'owner' || (actor.role === 'admin' && (actor.userId === target.authorId || actor.permissions.has('podcasts:edit-others'))));
}
/** A reviewer may not see or operate on their own submission in the review flow. */
export function canReviewPodcast(actor: PodcastActor, target: PodcastTarget): boolean {
  return target.state === 'pending' && actor.userId !== target.authorId && actor.userId !== target.submitterId && granted(actor, PODCAST_GRANTS.review);
}
/** Owner can publish their own content without a review; other authors cannot. */
export function canPublishOwnPodcast(actor: PodcastActor, target: PodcastTarget): boolean {
  return actor.role === 'owner' && actor.userId === target.authorId && target.state !== 'pending';
}
/** Active admins can delete their own publication; others require a separate grant. */
export function canDeletePodcast(actor: PodcastActor, target: PodcastTarget): boolean {
  return target.state === 'published' && (actor.role === 'owner' || (actor.role === 'admin' && (actor.userId === target.authorId || actor.permissions.has(PODCAST_GRANTS.delete))));
}
