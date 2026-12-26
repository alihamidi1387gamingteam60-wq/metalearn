import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('send and delete confirmation dialogs share readable text spacing',()=>{
 const css=readFileSync('src/features/notifications/notifications.css','utf8');
 assert.match(css,/\.notification-delete-dialog h2\s*\{[^}]*margin:\s*0 0 14px/);
 assert.match(css,/\.notification-delete-dialog p\s*\{[^}]*margin:\s*0 0 18px/);
 for(const file of ['NotificationSendDialog.tsx','NotificationDeleteDialog.tsx'])assert.match(readFileSync(`src/features/notifications/${file}`,'utf8'),/className="notification-delete-dialog/);
});
