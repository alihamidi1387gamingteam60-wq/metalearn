import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('user deletion warns of owned podcast and future content and reports incomplete cleanup',async()=>{
 const source=await readFile(new URL('../src/features/administration/UsersPage.tsx',import.meta.url),'utf8');
 assert.match(source,/همهٔ پادکست‌های متعلق به کاربر/);
 assert.match(source,/دیدگاه‌های کاربر و همه پاسخ‌های زیر آن‌ها، حتی پاسخ‌های دیگران/);
 assert.match(source,/حذف دیدگاه‌ها هنوز پیاده‌سازی نشده/);
 assert.match(source,/مقاله یا دوره‌ای/);
 assert.match(source,/حذف مقاله، دوره و سفارش هنوز پیاده‌سازی نشده/);
 assert.match(source,/cleanupComplete===false/);
 assert.match(source,/journal حذف را دستی بررسی/);
});
