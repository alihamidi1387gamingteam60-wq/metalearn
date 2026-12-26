/** Edit workflow contract only; the future transactional service must revalidate
 * the session and grants. Not wired to routes until the complete workflow exists. */
export type PodcastEditActor = { userId: string; role: 'owner' | 'admin'; permissions: ReadonlySet<string> };
export type PodcastEditTarget = { authorId: string; hasPendingRevision: boolean };
export const EDIT_OTHERS_PODCASTS = 'podcasts:edit-others';

/** An existing pending version is never silently replaced, including by Owner. */
export function canRequestPodcastEdit(actor: PodcastEditActor, target: PodcastEditTarget): boolean {
  if (target.hasPendingRevision) return false;
  if (actor.role === 'owner') return true;
  return actor.role === 'admin' && (actor.userId === target.authorId || actor.permissions.has(EDIT_OTHERS_PODCASTS));
}
/** Direct publication of edits belongs exclusively to Owner. */
export function canPublishPodcastEditDirectly(actor: PodcastEditActor): boolean { return actor.role === 'owner'; }
/** Neither the author nor the submitter may review their own pending revision. */
export function canReviewPodcastEdit(actor: PodcastEditActor, target: PodcastEditTarget & { submitterId: string }): boolean {
  if (!target.hasPendingRevision || actor.userId === target.authorId || actor.userId === target.submitterId) return false;
  return actor.role === 'owner' || (actor.role === 'admin' && actor.permissions.has('podcasts:approve'));
}
