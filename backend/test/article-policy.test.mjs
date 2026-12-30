import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canRequestArticleEdit,canPublishArticleEditDirectly,canReviewArticle,canDeletePublishedArticle,articleCommentScope,canModerateArticleComment} from '../dist/modules/cms/content/articles/policies/article-policy.js';
import {ADMIN_PERMISSIONS,DEFAULT_ADMIN_PERMISSIONS} from '../dist/modules/authorization/policies/catalog.js';
const actor=(userId,role='admin',...permissions)=>({userId,role,permissions:new Set(permissions)});
test('article capabilities are grantable but never default',()=>{
 assert.ok(!ADMIN_PERMISSIONS.includes('articles:read'));
 for(const permission of ['articles:update','articles:approve','articles:delete','articles:edit-others','comments:articles:moderate']) {assert.ok(ADMIN_PERMISSIONS.includes(permission));assert.ok(!DEFAULT_ADMIN_PERMISSIONS.includes(permission));}
});
test('article workflow contract matches podcast self-review and edit restrictions',()=>{
 const owner=actor('owner','owner'), admin=actor('a'), reviewer=actor('r','admin','articles:approve'), editor=actor('e','admin','articles:edit-others');
 const target={authorId:'a',hasPendingRevision:false};
 assert.equal(canRequestArticleEdit(admin,target),false);assert.equal(canRequestArticleEdit(actor('a','admin','articles:update'),target),true);assert.equal(canRequestArticleEdit(actor('x'),target),false);assert.equal(canRequestArticleEdit(editor,target),true);assert.equal(canRequestArticleEdit(owner,{...target,hasPendingRevision:true}),false);
 assert.equal(canPublishArticleEditDirectly(admin),false);assert.equal(canPublishArticleEditDirectly(owner),true);
 const pending={...target,hasPendingRevision:true,submitterId:'e'};
 assert.equal(canReviewArticle(reviewer,pending),true);assert.equal(canReviewArticle(actor('a','admin','articles:approve'),pending),false);assert.equal(canReviewArticle(actor('e','admin','articles:approve'),pending),false);assert.equal(canReviewArticle(owner,{...pending,submitterId:'owner'}),false);
 assert.equal(canDeletePublishedArticle(actor('a','admin','articles:delete'),{authorId:'a',published:true}),true);assert.equal(canDeletePublishedArticle(actor('b','admin','articles:delete'),{authorId:'a',published:true}),true);assert.equal(canDeletePublishedArticle(actor('a','admin','articles:update'),{authorId:'a',published:true}),true);assert.equal(canDeletePublishedArticle(actor('owner','owner'),{authorId:'a',published:true}),true);assert.equal(canDeletePublishedArticle(actor('a','admin'),{authorId:'a',published:true}),false);
});
test('article comment scope and self approval mirror podcast rules',()=>{
 const own=actor('a','admin','articles:update'), moderator=actor('m','admin','comments:articles:moderate');
 assert.equal(articleCommentScope(own),'own');assert.equal(articleCommentScope(moderator),'all');assert.equal(articleCommentScope(actor('x')),'none');
 assert.equal(canModerateArticleComment(own,{articleAuthorId:'b',commentAuthorId:'c'},'delete'),false);
 assert.equal(canModerateArticleComment(own,{articleAuthorId:'a',commentAuthorId:'a'},'approve'),false);
 assert.equal(canModerateArticleComment(moderator,{articleAuthorId:'b',commentAuthorId:'m'},'reply'),false);
 assert.equal(canModerateArticleComment(moderator,{articleAuthorId:'b',commentAuthorId:'c'},'approve'),true);
});
