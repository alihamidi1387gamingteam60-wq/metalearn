import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canCreatePodcast, canViewOwnPodcasts, canViewAllPublishedPodcasts, canViewReviewQueue, canEditPodcast, canReviewPodcast, canPublishOwnPodcast, canDeletePodcast, PODCAST_GRANTS } from '../dist/modules/cms/content/podcasts/policies/podcast-policy.js';
import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, normalizeAdminPermissions } from '../dist/modules/authorization/policies/catalog.js';
import { podcastIdSchema, approvePodcastSchema, reviewFeedbackSchema, deletePodcastSchema } from '../dist/modules/cms/content/podcasts/validators/podcast-review-validators.js';

const owner={userId:'owner',role:'owner',permissions:new Set()},author={userId:'author',role:'admin',permissions:new Set(Object.values(PODCAST_GRANTS))};
const moderator={userId:'other',role:'admin',permissions:new Set(Object.values(PODCAST_GRANTS))};
const limited={userId:'other',role:'admin',permissions:new Set()};
const target=(state,authorId='author')=>({authorId,state});

test('management combines podcast production and global view; review remains separate',()=>{
  const invalidRole={userId:'unknown',role:'teacher',permissions:new Set(Object.values(PODCAST_GRANTS))};assert.equal(canCreatePodcast(invalidRole),false);assert.equal(canDeletePodcast(invalidRole,target('published')),false);
  assert.ok(canCreatePodcast(owner));assert.ok(canCreatePodcast(author));assert.ok(canViewOwnPodcasts(author));assert.ok(!canCreatePodcast(limited));
  assert.ok(canViewAllPublishedPodcasts(moderator));assert.ok(!canViewAllPublishedPodcasts(limited));assert.ok(canViewReviewQueue(moderator));
  assert.equal(PODCAST_GRANTS.all,PODCAST_GRANTS.create);
  for(const [grant,check] of [[PODCAST_GRANTS.create,canCreatePodcast],[PODCAST_GRANTS.all,canViewAllPublishedPodcasts],[PODCAST_GRANTS.review,canViewReviewQueue]]) {
    const actor={...limited,permissions:new Set([grant])};assert.equal(check(actor),true);
    for(const [other,checkOther] of [[PODCAST_GRANTS.create,canCreatePodcast],[PODCAST_GRANTS.all,canViewAllPublishedPodcasts],[PODCAST_GRANTS.review,canViewReviewQueue]])if(other!==grant)assert.equal(checkOther(actor),false);
  }
});
test('only author edits; no review of own pending content; only owner or another authorized admin deletes',()=>{
  for(const state of ['draft','changes_requested','published']){assert.ok(canEditPodcast(author,target(state)));assert.equal(canEditPodcast(moderator,target(state)),false);assert.equal(canEditPodcast(owner,target(state)),true)}
  assert.equal(canEditPodcast(author,target('pending')),false);assert.equal(canReviewPodcast(author,target('pending')),false);assert.ok(canReviewPodcast(moderator,target('pending')));assert.ok(canReviewPodcast(owner,target('pending')));assert.equal(canReviewPodcast(moderator,target('draft')),false);
  assert.ok(canPublishOwnPodcast(owner,target('draft','owner')));assert.equal(canReviewPodcast(owner,target('pending','owner')),false);assert.equal(canPublishOwnPodcast(author,target('draft')),false);
  assert.equal(canDeletePodcast(author,target('published')),true);assert.ok(canDeletePodcast(moderator,target('published')));assert.ok(canDeletePodcast(owner,target('published')));assert.equal(canDeletePodcast(limited,target('published')),false);
  for(const state of ['draft','pending','changes_requested']) for(const actor of [owner,author,moderator,limited]) assert.equal(canDeletePodcast(actor,target(state)),false);
});
test('review and deletion validators require exact confirmation or a reason and reject foreign fields',()=>{
  const id='11111111-1111-4111-8111-111111111111';assert.ok(!podcastIdSchema.validate({podcastId:id}).error);
  assert.ok(!approvePodcastSchema.validate({revisionId:id,confirmation:'تایید'}).error);assert.ok(approvePodcastSchema.validate({revisionId:id,confirmation:'yes'}).error);assert.ok(approvePodcastSchema.validate({revisionId:id,confirmation:'تایید',extra:true}).error);
  assert.ok(!reviewFeedbackSchema.validate({revisionId:id,reason:'اصلاح صدا',confirmation:'رد درخواست'}).error);assert.ok(reviewFeedbackSchema.validate({revisionId:id,reason:'اصلاح صدا'}).error);assert.ok(reviewFeedbackSchema.validate({revisionId:id,reason:'اصلاح صدا',confirmation:'اشتباه'}).error);assert.ok(reviewFeedbackSchema.validate({revisionId:id,reason:'  ',confirmation:'رد درخواست'}).error);assert.ok(!deletePodcastSchema.validate({revisionId:id,reason:'اصلاح صدا'}).error);assert.ok(deletePodcastSchema.validate({revisionId:'bad',reason:'test'}).error);
});

test('management and delete grants are separately assignable and disabled by default',()=>{
  for(const grant of [PODCAST_GRANTS.all,PODCAST_GRANTS.delete]) { assert.ok(ADMIN_PERMISSIONS.includes(grant)); assert.ok(!DEFAULT_ADMIN_PERMISSIONS.includes(grant)); assert.deepEqual(normalizeAdminPermissions([grant]),[grant]); }
  const deleteOnly={...limited,permissions:new Set([PODCAST_GRANTS.delete])};assert.ok(canDeletePodcast(deleteOnly,target('published')));assert.equal(canViewAllPublishedPodcasts(deleteOnly),true);assert.equal(canReviewPodcast(deleteOnly,target('pending')),false);
  const viewOnly={...limited,permissions:new Set([PODCAST_GRANTS.all])};assert.ok(canViewAllPublishedPodcasts(viewOnly));assert.equal(canDeletePodcast(viewOnly,target('published')),false);
});
