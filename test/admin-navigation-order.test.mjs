import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
const require=createRequire(import.meta.url);
test('podcasts precede audit without changing independent menu permissions',()=>{
 const mocks={'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/navigation':{useRouter:()=>({})},'@/components/ui/avatar/AccountAvatar':{AccountAvatar:()=>null},'@/components/ui/icon/Icon':{Icon:()=>null},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'@/features/auth/auth-ui-context':{useAuthUI:()=>({profile:{}})},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/features/dashboard/dashboard.css':{},'./administration.css':{},'@/features/notifications/NotificationUnreadBadge':{NotificationUnreadBadge:()=>React.createElement('span',{className:'notification-unread-badge'},'4')},'@/features/notifications/NotificationsPage':{NotificationsPage:()=>null},'@/features/notifications/NotificationDetailPage':{NotificationDetailPage:()=>null}};
 for(const [path,name] of [['./AdministrationPage','AdministrationPage'],['./UsersPage','UsersPage'],['./UserDetailPage','UserDetailPage'],['./AdminRosterDetail','AdminRosterDetail'],['./AdminDetailPage','AdminDetailPage'],['./AuditDetailPage','AuditDetailPage'],['./podcasts/PodcastEditPage','PodcastEditPage'],['./podcasts/PodcastDetailPage','PodcastDetailPage'],['./podcasts/PodcastsPage','PodcastsPage']])mocks[path]={[name]:()=>null};
 const code=ts.transpileModule(readFileSync('src/features/administration/AdminWorkspace.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);
 const render=(permissions,tab='podcasts')=>renderToStaticMarkup(React.createElement(mod.exports.AdminWorkspace,{tab,staffPermissions:permissions}));
 const owner=render(undefined);assert.ok(owner.includes('href="/admin/notifications"')); assert.ok(owner.indexOf('href="/admin/audit"')<owner.indexOf('href="/admin/notifications"'));assert.ok(owner.indexOf('href="/admin/notifications"')<owner.indexOf('دوره‌ها')); assert.ok(owner.indexOf('href="/admin/notifications"')<owner.indexOf('تنظیمات')); assert.ok(owner.indexOf('href="/admin/podcasts"')<owner.indexOf('href="/admin/audit"'));
 const activeNotice=render(undefined,'notifications').match(/<a[^>]*href="\/admin\/notifications"[^>]*>[\s\S]*?<\/a>/)[0];assert.match(activeNotice,/notification-unread-badge[^>]*>4/);assert.doesNotMatch(activeNotice,/<i/);assert.match(owner,/<a[^>]*href="\/admin\/podcasts"[^>]*>[\s\S]*?<i><\/i><\/a>/);
 const both=render(['podcasts:approve','access-audit:read']);assert.ok(both.includes('href="/admin/podcasts/queue"'));assert.ok(both.indexOf('href="/admin/podcasts/queue"')<both.indexOf('href="/admin/audit"'));
 const audit=render(['access-audit:read']);assert.ok(audit.includes('href="/admin/notifications"'));assert.ok(audit.includes('href="/admin/audit"'));assert.ok(audit.indexOf('href="/admin/audit"')<audit.indexOf('href="/admin/notifications"'));assert.ok(audit.includes('href="/admin/podcasts/mine"'));assert.ok(!audit.includes('href="/admin/podcasts/queue"'));
 const podcasts=render(['podcasts:update']);assert.ok(podcasts.includes('href="/admin/podcasts"'));assert.ok(!podcasts.includes('href="/admin/audit"'));
});
