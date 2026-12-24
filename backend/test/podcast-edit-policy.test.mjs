import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canRequestPodcastEdit,canPublishPodcastEditDirectly,canReviewPodcastEdit,EDIT_OTHERS_PODCASTS} from '../dist/modules/cms/content/podcasts/policies/podcast-edit-policy.js';
const actor=(userId,role='admin',permissions=[])=>({userId,role,permissions:new Set(permissions)});
const owner=actor('owner','owner'),author=actor('author'),editor=actor('editor','admin',[EDIT_OTHERS_PODCASTS]),reviewer=actor('reviewer','admin',['podcasts:approve']);
const published={authorId:'author',hasPendingRevision:false};
test('only the author, owner, or an independently granted editor can submit, and no one replaces pending work',()=>{
 assert.equal(canRequestPodcastEdit(owner,published),true);assert.equal(canRequestPodcastEdit(author,published),true);
 assert.equal(canRequestPodcastEdit(editor,published),true);assert.equal(canRequestPodcastEdit(reviewer,published),false);
 assert.equal(canRequestPodcastEdit(actor('x','teacher',[EDIT_OTHERS_PODCASTS]),published),false);
 for(const person of [owner,author,editor,reviewer])assert.equal(canRequestPodcastEdit(person,{...published,hasPendingRevision:true}),false);
});
test('only Owner publishes directly and neither author nor editor can review their own revision',()=>{
 for(const person of [author,editor,reviewer])assert.equal(canPublishPodcastEditDirectly(person),false);
 assert.equal(canPublishPodcastEditDirectly(owner),true);
 const pending={...published,hasPendingRevision:true,submitterId:'editor'};
 assert.equal(canReviewPodcastEdit(actor('author','admin',['podcasts:approve']),pending),false);
 assert.equal(canReviewPodcastEdit(actor('editor','admin',['podcasts:approve']),pending),false);
 assert.equal(canReviewPodcastEdit(reviewer,pending),true);assert.equal(canReviewPodcastEdit(owner,pending),true);
 assert.equal(canReviewPodcastEdit(reviewer,{...pending,hasPendingRevision:false}),false);
});
