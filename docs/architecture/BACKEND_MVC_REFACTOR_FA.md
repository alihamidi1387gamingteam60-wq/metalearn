# مرزبندی بک‌اند و وضعیت بازآرایی

این سند وضعیت واقعی کار را ثبت می‌کند؛ بازآرایی کل بک‌اند هنوز تمام نشده است. هدف حفظ قرارداد HTTP، ترتیب middleware، کوکی‌ها، مجوزها، تراکنش‌ها و SQL است، نه تغییر رفتار یا ادعای اثبات هم‌ارزی کامل. Next.js رابط کاربر (view) است؛ Express API، controller و منطق برنامه را ارائه می‌کند. MVC برای API به معنی مجبورکردن تمام کد به کلاس یا تعداد ثابتی فایل نیست.

## قرارداد ساختار

- فایل route مسیر، ترتیب middleware و اتصال controller را مشخص می‌کند؛ منطق دیتابیس یا پاسخ تفصیلی را آنجا اضافه نکنید.
- controller ورودی HTTP را اعتبارسنجی، هویت تأییدشده را دریافت، سرویس را فراخوانی و پاسخ HTTP را تبدیل می‌کند. validation کوچک و مرتبط می‌تواند کنار controller بماند.
- service قوانین عملیات و تراکنش‌های لازم را نگه می‌دارد؛ نباید به req/res وابسته شود. در عملیات کوچک پروفایل، `profile-writer.ts` در عمل لایه دسترسی به داده است، نه یک سرویس ساختگیِ عبوری.
- جداکردن repository تنها وقتی مفید است که مرز پایداری/پیچیدگی واقعی داشته باشد؛ نباید تراکنش یا قفل را صرفاً برای ساختن یک لایه پراکنده کرد.
- authorization، CSRF، محدودیت‌ها و کنترل خطا به همان ترتیب قبلی باقی بمانند. تغییر دسترسی و نشست حساس است: صرف جداسازی فایل به معنی ارزیابی امنیت یا بهبود سرعت نیست.

## بازآرایی انجام‌شده در این مرحله

- پروفایل: `profile-routes.ts` → `profile-controller.ts` → `profile-writer.ts`؛ SQL و شرط اعتبار نشست بدون تغییر مانده است.
- مدیریت نشست: `session-management-routes.ts` → `session-management-controller.ts` → `session-management.ts`.
- تغییر رمز: `password-change-routes.ts` → `password-change-controller.ts` → `password-change.ts`.
- ایمیل: `email-routes.ts` → `email-controller.ts` → `email-verification.ts`.
- تماس: `pending-contact-routes.ts` → `pending-contact-controller.ts` → `pending-contact.ts`.
- مدیریت دسترسی: `authorization/access-routes.ts` → `access-controller.ts` → `access-management.ts`.

ترتیب مسیرها و middlewareها و رفتار CSRF، احراز هویت، پاسخ خطا و کوکی‌ها باید در هر تغییر بعدی نیز حفظ و با تست API بررسی شوند. تست‌های mock پایگاه داده واقعی، هم‌زمانی و سرویس‌های خارجی را اثبات نمی‌کنند؛ migration اجرا نشده است.

## باقی‌مانده

سایر routeها از جمله `auth/routes.ts`، ثبت‌نام، بازیابی، Google و آپلود آواتار هنوز به همین ساختار منتقل نشده‌اند. هر کدام نیاز به بررسی جداگانه ترتیب middleware و قرارداد موجود و تست پیش و پس از جابه‌جایی دارد؛ احراز هویت، OAuth، آپلود و تراکنش‌ها به‌خصوص حساس‌اند. همچنین باید در محیط کنترل‌شده، تست MariaDB واقعی، مرورگر و ارائه‌دهنده‌ها با پیکربندی مجاز انجام شود. تا آن زمان نمی‌توان یکسان بودن کامل سایت در همه شرایط را تضمین کرد.

## منابع بررسی‌شده

- Express، [راهنمای middleware](https://expressjs.com/en/guide/using-middleware/) و [مدیریت خطا](https://expressjs.com/en/guide/error-handling/): ترتیب middleware و در Express 5 انتقال خودکار ردشدن promise برگردانده‌شده به error handler.
- MDN، [Express routes and controllers](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs/routes): تفکیک route و handler/controller، بدون الزام به معماری خاص برای همه برنامه‌ها.
- Paixão و همکاران، [مطالعه تجربی cohesion/coupling و اختلال ناشی از بازماژول‌بندی](https://discovery.ucl.ac.uk/id/eprint/1576532/): همبستگی ساختاری باید در کنار هزینه تغییر سنجیده شود؛ این مقاله اندازه مطلوب فایل یا معماری MVC خاصی تجویز نمی‌کند.
