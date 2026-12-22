# مرزبندی بک‌اند و وضعیت بازآرایی

این سند وضعیت واقعی مرزبندی route و controller در بک‌اند را ثبت می‌کند؛ این به معنی بازنویسی یا اثبات کیفیت همه فایل‌های پروژه نیست. هدف حفظ قرارداد HTTP، ترتیب middleware، کوکی‌ها، مجوزها، تراکنش‌ها و SQL است، نه تغییر رفتار یا ادعای اثبات هم‌ارزی کامل. Next.js رابط کاربر (view) است؛ Express API، controller و منطق برنامه را ارائه می‌کند. MVC برای API به معنی مجبورکردن تمام کد به کلاس یا تعداد ثابتی فایل نیست.

## قرارداد ساختار

- فایل route مسیر، ترتیب middleware و اتصال controller را مشخص می‌کند؛ منطق دیتابیس یا پاسخ تفصیلی را آنجا اضافه نکنید.
- controller از validator استفاده می‌کند، هویت تأییدشده را دریافت، سرویس را فراخوانی و پاسخ HTTP را تبدیل می‌کند. schemaهای Joi در پوشه validators همان ماژول قرار دارند.
- service قوانین عملیات و تراکنش‌های لازم را نگه می‌دارد؛ نباید به req/res وابسته شود. در عملیات کوچک پروفایل، `profile-writer.ts` در عمل لایه دسترسی به داده است، نه یک سرویس ساختگیِ عبوری.
- جداکردن repository تنها وقتی مفید است که مرز پایداری/پیچیدگی واقعی داشته باشد؛ نباید تراکنش یا قفل را صرفاً برای ساختن یک لایه پراکنده کرد.
- authorization، CSRF، محدودیت‌ها و کنترل خطا به همان ترتیب قبلی باقی بمانند. تغییر دسترسی و نشست حساس است: صرف جداسازی فایل به معنی ارزیابی امنیت یا بهبود سرعت نیست.

## پوشه‌بندی کنونی

در `backend/src/modules/auth/` پوشه‌های `routes/`، `controllers/`، `validators/`، `services/`، `repositories/` و `support/` وجود دارند. در `backend/src/modules/authorization/` نیز `routes/`، `controllers/`، `validators/`، `services/`، `middleware/` و `policies/` قرار دارند. اعتبارسنج ایمیل مخصوص provider نیز در `backend/src/modules/email/validators/` است. ماژول‌های کوچک‌تر بی‌دلیل به پوشه‌های تک‌فایلی متعدد شکسته نشده‌اند.

ترتیب نمونه: `auth/routes/profile-routes.ts` → `auth/controllers/profile-controller.ts` → `auth/repositories/profile-writer.ts` و schema در `auth/validators/profile-validators.ts`. برای اعتبارسنجی ورودی schema تنها قالب و محدودیت‌ها را مشخص می‌کند؛ controller تبدیل نتیجه به پاسخ HTTP را انجام می‌دهد. قواعد ضروری و بررسی مجدد داخل service و تراکنش حذف نشده‌اند.

## بازآرایی انجام‌شده

- پروفایل: `profile-routes.ts` → `profile-controller.ts` → `profile-writer.ts`؛ SQL و شرط اعتبار نشست بدون تغییر مانده است.
- مدیریت نشست: `session-management-routes.ts` → `session-management-controller.ts` → `session-management.ts`.
- تغییر رمز: `password-change-routes.ts` → `password-change-controller.ts` → `password-change.ts`.
- ایمیل: `email-routes.ts` → `email-controller.ts` → `email-verification.ts`.
- تماس: `pending-contact-routes.ts` → `pending-contact-controller.ts` → `pending-contact.ts`.
- مدیریت دسترسی: `authorization/routes/access-routes.ts` → `access-controller.ts` → `access-management.ts`.
- ورود، خروج، refresh و احراز دوباره: `password-routes.ts` → `password-controller.ts` → `password-login.ts`.
- ثبت‌نام: `registration-routes.ts` → `registration-controller.ts` → `registration-service.ts`.
- بازیابی: `recovery-routes.ts` → `recovery-controller.ts` → `recovery-service.ts`.
- گوگل: `google-routes.ts` → `google-controller.ts` → `google-service.ts`.
- عکس پروفایل: `avatar-photo-routes.ts` → `avatar-photo-controller.ts` → `avatar-photo.ts`. middleware محدودیت، رزرو و دریافت فایل همچنان در route باقی می‌مانند؛ ترتیب آن‌ها برای جلوگیری از بارگذاری قبل از مجوز مهم است.

ترتیب مسیرها و middlewareها و رفتار CSRF، احراز هویت، پاسخ خطا و کوکی‌ها باید در هر تغییر بعدی نیز حفظ و با تست API بررسی شوند. تست‌های mock پایگاه داده واقعی، هم‌زمانی و سرویس‌های خارجی را اثبات نمی‌کنند؛ migration اجرا نشده است.

## باقی‌مانده

تمام فایل‌های route موجود در ماژول‌های auth و authorization برای handlerها به controller وصل شده‌اند؛ middlewareهای امنیت و upload عمداً middleware مانده‌اند. خود serviceها، اسکریپت‌ها، فرانت‌اند و سایر ماژول‌ها به‌صورت جامع بازطراحی نشده‌اند. React/Next را نباید به اجبار به MVC سرور تبدیل کرد. تست MariaDB واقعی، مرورگر یکپارچه و ارائه‌دهنده‌ها با پیکربندی مجاز همچنان باقی است؛ تا آن زمان نمی‌توان یکسان بودن کامل سایت در همه شرایط را تضمین کرد.

## منابع بررسی‌شده

- Express، [راهنمای middleware](https://expressjs.com/en/guide/using-middleware/) و [مدیریت خطا](https://expressjs.com/en/guide/error-handling/): ترتیب middleware و در Express 5 انتقال خودکار ردشدن promise برگردانده‌شده به error handler.
- MDN، [Express routes and controllers](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs/routes): تفکیک route و handler/controller، بدون الزام به معماری خاص برای همه برنامه‌ها.
- Paixão و همکاران، [مطالعه تجربی cohesion/coupling و اختلال ناشی از بازماژول‌بندی](https://discovery.ucl.ac.uk/id/eprint/1576532/): همبستگی ساختاری باید در کنار هزینه تغییر سنجیده شود؛ این مقاله اندازه مطلوب فایل یا معماری MVC خاصی تجویز نمی‌کند.
