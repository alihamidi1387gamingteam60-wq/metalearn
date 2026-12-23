import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canCreatePodcast, canViewOwnPodcasts, canViewAllPublishedPodcasts, canViewReviewQueue, canEditPodcast, canReviewPodcast, canPublishOwnPodcast, canDeletePodcast, PODCAST_GRANTS } from '../dist/modules/cms/content/podcasts/policies/podcast-policy.js';
import { podcastIdSchema, approvePodcastSchema, reviewFeedbackSchema, deletePodcastSchema } from '../dist/modules/cms/content/podcasts/validators/podcast-review-validators.js';

const owner={userId:'owner',role:'owner',permissions:new Set()},author={userId:'author',role:'admin',permissions:new Set(Object.values(PODCAST_GRANTS))};
const moderator={userId:'other',role:'admin',permissions:new Set(Object.values(PODCAST_GRANTS))};
const limited={userId:'other',role:'admin',permissions:new Set()};
const target=(state,authorId='author')=>({authorId,state});

test('independent grants gate podcast production, moderation, global view and deletion',()=>{
  const invalidRole={userId:'unknown',role:'teacher',permissions:new Set(Object.values(PODCAST_GRANTS))};assert.equal(canCreatePodcast(invalidRole),false);assert.equal(canDeletePodcast(invalidRole,target('published')),false);
  assert.ok(canCreatePodcast(owner));assert.ok(canCreatePodcast(author));assert.ok(canViewOwnPodcasts(author));assert.ok(!canCreatePodcast(limited));
  assert.ok(canViewAllPublishedPodcasts(moderator));assert.ok(!canViewAllPublishedPodcasts(limited));assert.ok(canViewReviewQueue(moderator));
  for(const [grant,check] of [[PODCAST_GRANTS.create,canCreatePodcast],[PODCAST_GRANTS.all,canViewAllPublishedPodcasts],[PODCAST_GRANTS.review,canViewReviewQueue]]) {
    const actor={...limited,permissions:new Set([grant])};assert.equal(check(actor),true);
    for(const [other,checkOther] of [[PODCAST_GRANTS.create,canCreatePodcast],[PODCAST_GRANTS.all,canViewAllPublishedPodcasts],[PODCAST_GRANTS.review,canViewReviewQueue]])if(other!==grant)assert.equal(checkOther(actor),false);
  }
});
test('only author edits; no review of own pending content; only owner or another authorized admin deletes',()=>{
  for(const state of ['draft','changes_requested','published']){assert.ok(canEditPodcast(author,target(state)));assert.equal(canEditPodcast(moderator,target(state)),false);assert.equal(canEditPodcast(owner,target(state)),false)}
  assert.equal(canEditPodcast(author,target('pending')),false);assert.equal(canReviewPodcast(author,target('pending')),false);assert.ok(canReviewPodcast(moderator,target('pending')));assert.ok(canReviewPodcast(owner,target('pending')));assert.equal(canReviewPodcast(moderator,target('draft')),false);
  assert.ok(canPublishOwnPodcast(owner,target('draft','owner')));assert.equal(canReviewPodcast(owner,target('pending','owner')),false);assert.equal(canPublishOwnPodcast(author,target('draft')),false);
  for(const state of ['draft','pending','changes_requested','published']){assert.equal(canDeletePodcast(author,target(state)),false);assert.ok(canDeletePodcast(moderator,target(state)));assert.ok(canDeletePodcast(owner,target(state)));assert.equal(canDeletePodcast(limited,target(state)),false)}
});
test('review and deletion validators require exact confirmation or a reason and reject foreign fields',()=>{
  const id='11111111-1111-4111-8111-111111111111';assert.ok(!podcastIdSchema.validate({podcastId:id}).error);
  assert.ok(!approvePodcastSchema.validate({revisionId:id,confirmation:'تایید'}).error);assert.ok(approvePodcastSchema.validate({revisionId:id,confirmation:'yes'}).error);assert.ok(approvePodcastSchema.validate({revisionId:id,confirmation:'تایید',extra:true}).error);
  for(const schema of [reviewFeedbackSchema,deletePodcastSchema]){assert.ok(!schema.validate({revisionId:id,reason:'اصلاح صدا'}).error);assert.ok(schema.validate({revisionId:id,reason:'   '}).error);assert.ok(schema.validate({revisionId:'bad',reason:'test'}).error)}
});
