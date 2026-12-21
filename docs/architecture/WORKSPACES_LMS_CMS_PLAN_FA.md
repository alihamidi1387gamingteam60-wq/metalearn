# نقشهٔ پیشنهادی Workspace، LMS و CMS متالرن

تکمیل گفت‌وگوی طراحی پنل‌ها، منوی پروفایل و مرز ماژول‌ها: [طرح رابط پنل‌ها و معماری ماژولار](WORKSPACE_UI_MODULAR_DESIGN_FA.md).

وضعیت: **سند برنامه‌ریزی، منتظر تأیید دامنه توسط مالک؛ نه مشخصات نهایی و نه قابلیت پیاده‌سازی‌شده.** تاریخ بررسی: ۲۰۲۶-۱۲-۲۰. این سند برای برنامه‌ریزی جدیدتر است، اما جایگزین کد یا گزارش تست اجراشده نیست. مصوبات صریح کاربر بر یادداشت‌های قدیمی مقدم‌اند. پیش از هر migration از داده‌ها بکاپ گرفته و مجوز اجرای آن کسب شود.

## ۱. ارزیابی مخزن و محدودیت‌های فعلی

- یک frontend در ریشه با Next.js/React و یک backend مستقل Express/TypeScript در `backend/`؛ وابستگی و lockfile مستقل. فایل‌های root جابه‌جا یا monorepo manager اضافه نمی‌شوند.
- مسیرهای واقعی فعلی: `/`، `/login`، `/register`، `/forgot-password`، `/reset-password`، `/verify-email`، `/google-complete`، `/profile`؛ ورود/ثبت‌نام و بازیابی حالت modal/parallel route هم دارند. workspaceهای سه‌گانه هنوز ایجاد نشده‌اند.
- کامپوننت‌های theme، هدر، فرم و toast موجود حفظ می‌شوند. دادهٔ نمایش/جست‌وجوی دوره فعلاً در `src/features/courses/courses.data.ts` ثابت است، نه LMS واقعی.
- auth موجود شامل کاربر و تماس، رمز، حساب گوگل، ثبت‌نام، بازیابی، نشست، access و refresh و Owner CLI است. `/api/v1/me` اطلاعات امن و نقش‌ها را می‌دهد؛ workspace و مجوزهای پویا هنوز ندارد. محدودیت‌های تست واقعی را در `backend/README.md` بخوانید.
- JWT فعلی شناسهٔ کاربر و نشست را حمل می‌کند؛ نقش از دیتابیس خوانده می‌شود. `authorization.ts` فقط `profile:read`، `email:manage` و `contact:manage` را پوشش می‌دهد. owner/admin در حال حاضر مجوز مدیریتی اختصاصی ندارند.
- جدول‌های `users`، `user_contacts`، `roles`، `user_role_assignments`، `platform_owner` و auth موجودند. Owner عمداً از `platform_owner` خوانده می‌شود و ثبت `owner` در جدول انتساب نقش طبق migration 0009 ممنوع است؛ نقش Owner را نباید با یک مسیر موازی دوباره ساخت.
- جدول `user_consents` در schema فعلی نیست؛ صرفاً به دلیل حضور در طرح‌های قدیمی بازسازی نمی‌شود. وضعیت واقعی migrationها روی سیستم کاربر باید از تاریخچه و schema واقعی بررسی شود؛ گزارش موفقیت Owner CLI به‌تنهایی صحت تمام مسیرها را ثابت نمی‌کند.
- Permission catalog/set/delegation/audit، teacher profile، LMS، CMS و جداول/صفحات واقعی workspace هنوز ساخته نشده‌اند. تصاویر آواتار، آپلود رسانه و مدیریت سایت نیز پیاده نیستند.
- تست‌های mock جای تست مرورگر، Google/Resend، SQL و رقابت تراکنش‌ها در MariaDB واقعی را نمی‌گیرند. تأیید فعلی تلفن مالکیت واقعی را ثابت نمی‌کند؛ وضعیت آزمایشی برای حساب‌های پرامتیاز و بازیابی باید واضح بماند.

## ۲. تصمیم‌های مشخص‌شده و خطوط قرمز

1. یک حساب و UUID، سه workspace در یک frontend؛ backend و دیتابیس واحد، domainهای مجزا.
2. نقش‌ها additive: user پایه؛ teacher، admin و owner مستقل. **Teacher هرگز به‌تنهایی admin، owner، `/admin` یا مجوز مدیریتی نمی‌دهد.** کاربر عادیِ معلم‌شده فقط user+teacher و workspaceهای learner+teacher دارد؛ کاربر دارای admin/owner که مستقل تأیید معلم بگیرد، هر دو دسترسی را حفظ می‌کند. یادگیرندگی از enrollment است، نه نقش جداگانه.
3. teacher باید هم نقش مناسب و هم پروفایل تأییدشده و سیاست منبع مربوط را داشته باشد؛ profile ناقص به معنی حساب غیرفعال نیست.
4. owner/admin یک `/admin`، layout و مؤلفهٔ مشترک دارند. منو بر اساس دسترسی مؤثر است؛ backend هر عملیات و شیء را مستقل بررسی می‌کند. مدیر بدون مجوز مشخص نمی‌تواند خود/مدیر دیگر یا Owner را ارتقا دهد.
5. قابلیت محتوای معلم permission set اختیاری است نه role؛ فقط Owner و adminی که صریحاً مجاز شده بتوانند مجموعهٔ ازپیش‌تعریف‌شدهٔ مربوط را بدهند/پس بگیرند. انتشار مستقیم مقاله/پادکست **باز و منتظر تصمیم** است؛ پیشنهاد قدیمی انتشار مستقیم الزام تأییدشده تلقی نشود.
6. Staff Preview فقط برای فرد مجاز و منبع مشخص، خواندنی و بدون خرید، enrollment، پیشرفت، گواهی و آمار واقعی؛ مسیر/توکن و عملیات تغییر باید از یادگیری واقعی جدا شود و تست شود. یادگیری واقعی به enrollment مستقل وابسته است.
7. دوره/محتوای آموزشی متعلق به LMS و authoring؛ مقاله و پادکست مستقل متعلق به CMS؛ آرایش سایت domain جدا؛ پنل صرفاً workspace است، نه domain یا دیتابیس جدا.
8. پس از ورود عادی مسیر فعلی `/` حفظ می‌شود مگر کاربر آن را تغییر دهد. workspace switcher با همان نشست؛ preference فقط پیشنهاد مسیر است، نه مجوز. فقط صفحهٔ داخلی معتبر همان workspace قابل یادآوری است، با کنترل مجوز دوباره؛ ورودی بیرونی به عنوان redirect پذیرفته نمی‌شود.

## ۳. معماری و جریان پیشنهادی — تأیید فنی جداگانه لازم دارد

```text
One Account / Session
  ├── Public Site        /  courses  teachers  articles  podcasts
  ├── Learner            /dashboard
  ├── Teacher            /teacher    [approved profile + policy]
  └── Admin + Owner      /admin      [independent role + permissions]
        ↓ same-origin API
Express: session → central authorization → module policy/resource → service/repository
        ↓
MariaDB (identity, authorization, domain data) + separate file storage
```

پیشنهاد: مجوزها در catalog کنترل‌شدهٔ کد، منبع اعطا و scope در دیتابیس، policy اختصاصی کنار هر domain و backend مرجع مجوز باشد. `/me` یا endpoint اختصاصی فقط اطلاعات امن لازم برای UX و workspaceهای قابل دسترس را برگرداند. سرور نباید role/scope/ownership ارسالی کلاینت را بپذیرد. default deny؛ 401 بدون نشست، 403 بدون اختیار (و سیاست 404 در صورت ملاحظات حریم خصوصی جداگانه تعیین شود). دسترسی به فهرست، تعداد، جست‌وجو، صادرات و فایل نیز فیلتر شود.

الگوی پیشنهادی admin مانند تلگرام: Owner هنگام اعطای admin یک الگوی مجوز محدود را اعمال و بعداً برای همان حساب کم/زیاد کند. مجوز اجباریِ نقش نباید کلید خاموش Owner را بی‌اثر کند. مجوزهای مؤثر، منبع و محدوده‌شان در پنل قابل توضیح باشند؛ هم‌پوشانی نقش‌ها به‌اشتباه مجوز جداگانهٔ learner/teacher را حذف نکند. تغییر الگوی پیش‌فرض برای دیگر adminهای موجود خودکار اعمال نشود مگر صریحاً طراحی و تأیید شود. catalog، محدودهٔ داده‌های قابل مشاهده، delegation و سیاست لغو هنوز نیازمند تأیید جزئی‌اند.

audit تغییرات role/grant/delegation با actor، target، عمل، زمان و شناسه‌های لازم؛ تغییر و audit در تراکنش؛ عدم ثبت رمز، کوکی یا توکن؛ retention و دسترسی audit باید مشخص شود. برای دسترسی پرامتیاز باید step-up/احراز قوی، فرایند بازیابی و threat model جداگانه طراحی و پیش از انتشار واقعی تست شوند. حداقل مجوز برای حساب DB runtime و account جدا برای migrations؛ صاحب امتیاز مستقیم مدیریت DB می‌تواند schema و داده را تغییر دهد و تضمین مطلق در برابر او ممکن نیست.

## ۴. موجودیت‌های احتمالی — نه migration مصوب

| Domain | موجودیت‌های موجود / کاندید | وابستگی و مرز |
|---|---|---|
| IAM | موجود: users، contacts، roles، assignments، platform_owner، sessions؛ احتمالی: permissions، role-permission، permission sets و assignments/delegation، access audit | Owner منبع واحد؛ مجوز ناشناس بی‌اثر؛ تاریخچه/قیود و انقضای دسترسی طراحی شود |
| Teacher | teacher_profiles و application/status | user موجود + approval؛ teacher هرگز admin نمی‌شود |
| LMS/authoring | courses، sections، lessons، course_team، enrollments، lesson_progress | learner و instructor رابطه‌اند؛ قفل/انتشار و نسخهٔ درس باید طراحی شود |
| CMS | articles، podcasts/series/episodes، categories/tags، editorial state | author و ownership، انتشار عمومی مستقل از درس |
| Media | assets، storage key، kind/metadata، owner/visibility و روابط مصرف | فایل در object storage یا ذخیره‌سازی جدا؛ DB metadata؛ retention و حذف امن |
| Website | navigation، homepage configuration، banners، settings | CMS content مرجع؛ بدون کد/اسکریپت آزاد در نسخهٔ اولیه |
| Commerce | order، payment، transaction و در صورت نیاز entitlement/refund | جدا از role و enrollment؛ قیمت، واحد پول، درگاه و برگشت تصمیم‌نشده |
| Analytics | رویدادها/گزارش‌های تجمیع‌شده | دادهٔ شخصی حداقلی؛ از audit دسترسی و آمار preview جدا |

این‌ها نام‌های مفهومی‌اند؛ جدول نهایی، یکتایی، FK، ایندکس، نوع scope، هم‌زمانی و پشتیبان‌گیری هنگام طراحی هر برش مشخص می‌شود؛ همه یک‌جا ساخته نمی‌شوند. DB و object storage تراکنش مشترک ندارند: lifecycle موقت/نهایی، پاک‌سازی orphan و جبران خطا لازم است.

## ۵. نقشهٔ route و ناوبری — پیشنهادی، هنوز ایجاد نشده

| workspace | ناوبری و نمونه route | مجوز/وابستگی |
|---|---|---|
| عمومی | `/`, `/courses/[slug]`, `/teachers/[slug]`, `/articles/[slug]`, `/podcasts/[slug]`, `/categories/[slug]`, `/about`, `/contact` | فقط موارد عمومی/منتشرشده؛ `/` فعلی حفظ شود |
| learner | `/dashboard`, `/dashboard/courses`, `/dashboard/courses/[courseId]/learn`, `/dashboard/progress`, `/dashboard/profile`, `/dashboard/security`; بعداً wishlist، orders، transactions، certificates | user فعال؛ درس خصوصی نیازمند enrollment/entitlement؛ پروفایل فعلی `/profile` در زمان انتقال با تصمیم redirect حفظ شود |
| teacher | `/teacher`, `/teacher/courses`, `/teacher/courses/new`, `/teacher/courses/[courseId]/curriculum`, `/students`, `/questions`, `/teacher/content/articles`, `/teacher/content/podcasts`, `/teacher/profile`, `/teacher/support` | teacher مستقل + profile approved؛ عملیات روی دوره/محتوای مجاز؛ بخش CMS اختیاری |
| admin/owner مشترک | `/admin`, `/admin/users`, `/admin/teachers/applications`, `/admin/lms/courses`, `/admin/lms/enrollments`, `/admin/cms/articles`, `/admin/cms/podcasts`, `/admin/cms/pages`, `/admin/cms/media`, `/admin/website/navigation`, `/admin/website/homepage`, `/admin/website/banners`, `/admin/support`, `/admin/analytics` | عملیات و داده هر کدام مجوز/scope مستقل، بدون تکیه بر منو |
| افزودهٔ owner در همان layout | `/admin/access/admins`, `/admin/access/roles`, `/admin/access/permissions`, `/admin/access/permission-sets`, `/admin/access/delegations`, `/admin/access/audit`, `/admin/settings` | Owner یا admin صریحاً مجاز فقط در محدودهٔ delegation؛ مجوز مدیریت Owner/مدیر دیگر غیرمجاز در نسخهٔ اول |

بقیهٔ routeهای متن کاربر راهنمای احتمالی‌اند؛ با تکمیل هر domain تعریف شوند، نه صفحه‌های خالی. Route group مسیر URL را تغییر نمی‌دهد. منو و layout کنترل امنیتی نهایی نیستند؛ Next partial rendering را باید لحاظ کرد.

## ۶. Workspace Switcher و نمونه‌های مفهومی — نه طرح نهایی بصری

در منوی پروفایل دسکتاپ و نسخهٔ قابل لمس موبایل؛ نام حساب، workspace فعال، انتخاب workspaceهای مجاز، حساب/امنیت و خروج در بخش مستقل. با جابه‌جایی logout یا صدور session جدید نداریم. اگر مجوز تغییر کرده، UI در به‌روزرسانی بعدی اصلاح و API بلافاصله مستقل بررسی می‌کند؛ رفتار خطای شبکه با revocation اشتباه گرفته نشود. صفحهٔ آخر فقط وقتی داخلی، متعلق به همان workspace و هنوز مجاز باشد استفاده شود.

```text
[نام کاربر / آواتار]
  یادگیری       ← فعال
  معلم          ← فقط با مجوز و تأیید
  مدیریت        ← فقط admin/owner مستقل و مجاز
  ─────────────
  حساب و امنیت | خروج
```

پیش از طراحی همهٔ صفحات، هفت preview/prototype مجزا با طراحی فعلی، حالت موبایل/RTL/LTR و دادهٔ نمایشی صریح ارائه و برای طرح نهایی تأیید گرفته شود؛ این سند فقط شرح محتوای نمایشی است و ماکاپ بصری تولید نکرده:
1. منوی پروفایل و switcher: حساب، workspace فعال، انتخاب‌های مجاز.
2. learner: ادامهٔ یادگیری، دوره‌های من، پیشرفت و حالت خالی.
3. teacher: دوره‌های مجاز، پیش‌نویس/منتظر بررسی، پرسش‌ها.
4. admin: خلاصهٔ عملیاتی و منوی محدود به دسترسی.
5. owner: همان admin با گروه‌های اضافهٔ کنترل دسترسی و audit.
6. CMS: فهرست مقاله/پادکست، وضعیت، فیلتر، عملیات بر اساس مالکیت.
7. LMS: فهرست دوره‌ها، وضعیت انتشار، عملیات مجاز و مسیر curriculum.

## ۷. فهرست قابلیت‌ها و پیشنهاد اولویت — همه منتظر تأیید محدوده

**MVP پیشنهادی** یعنی مفیدترین برش ابتدایی؛ این جدول تأیید محصول یا تعهد زمان نیست.

| قابلیت و کار | Workspace / مالک domain / نقش‌های احتمالی | پیشنهاد | وابستگی |
|---|---|---|---|
| حساب، نشست و پروفایل فعلی | همه / IAM / تمام حساب‌های فعال | موجود ولی نیازمند تثبیت و تست واقعی | auth و providerها |
| workspace switcher و دسترسی | همه / IAM + frontend / roles مستقل | MVP | authorization، `/me`، layout |
| اعطا/لغو admin و مجوزهای محدود + audit | admin / IAM / Owner | MVP | bootstrap، session، migration، تراکنش |
| الگوی مجوز و delegation محدود محتوای معلم | admin / IAM / Owner، admin مجاز | MVP برای مدیریت دسترسی | catalog و profile معلم |
| درخواست و تأیید معلم | learner/admin / Teacher / user و reviewer مجاز | MVP برای Teacher Studio | IAM، وضعیت profile |
| دوره، بخش، درس، draft و انتشار | teacher/admin/public / LMS / teacher و reviewer | MVP آموزشی پیشنهادی | teacher approval، scope و workflow |
| دوره‌های من، enrollment و درس | learner / LMS / user | MVP آموزشی پیشنهادی | دوره منتشرشده و access policy |
| تکمیل درس و ادامهٔ یادگیری | learner / LMS / enrolled user | MVP پیشنهادی | enrollment و lesson؛ تعریف completion |
| staff preview بدون رویداد واقعی | admin / LMS / staff مجاز | همراه اولین دورهٔ خصوصی/در انتظار بررسی | policy و رسانهٔ خصوصی |
| مقاله و انتشار | teacher/admin/public / CMS / owner/editor مجاز | برش مستقل پیشنهادی؛ تأیید زمان‌بندی | permission، author، storage |
| پادکست/قسمت | teacher/admin/public / CMS / author مجاز | بعد از مقاله پیشنهاد می‌شود | رسانه صوتی، storage، workflow |
| صفحات ساختاریافته و SEO | admin/public / CMS / editor مجاز | بعد از محتوا؛ تأیید کاربر | فرمت محتوا، sanitization و سیاست صفحه |
| رسانهٔ عکس/صوت/ویدئو | teacher/admin / Media / مجوزدار | زیرساخت کمینه همراه اولین مصرف‌کننده | storage، اعتبارسنجی، privacy و هزینه |
| منو، صفحهٔ اصلی، بنر، footer | admin/public / Website / مدیر مجاز | بعد از CMS پایه | محتوا و رسانه، تنظیمات ایمن |
| پرداخت، سفارش و بازپرداخت | learner/admin / Commerce / user، مالی مجاز | زمان و دامنه نامشخص | درگاه، قیمت، حقوق، entitlement |
| analytics و گزارش | teacher/admin / Analytics / محدوده‌دار | بعد از رویدادهای واقعی | تعاریف، حریم داده، فیلتر داده |
| آزمون، تکلیف، گواهی، بحث، حضور و غیاب | learner/teacher/admin / LMS | اختیاری یا آینده؛ نیازمند تصمیم | قواعد تصحیح، moderation، هزینه و پشتیبانی |
| Page Builder بصری | admin / Website | اختیاری و نیازمند تأیید صریح | طراحی و نگهداری پیچیده؛ در MVP فرض نشود |
| LTI / OneRoster / QTI / xAPI | سامانه‌های خارجی / interoperability | اختیاری بر اساس نیاز واقعی | استاندارد، نسخه، امنیت و آزمون انطباق؛ موجودیت‌های مستقل اکنون کافی‌اند |

LMS catalog: دوره‌های من، player و curriculum، ویدئو/متن/صوت/فایل، progress، preview، بررسی دوره، دانشجوی مرتبط و پشتیبانی؛ wishlist، یادداشت، bookmark، آزمون، نمره، گواهی، بحث و حضور جداگانه تصمیم‌گیری شوند. CMS catalog: مقاله، پادکست، دسته/برچسب، صفحه، رسانه، SEO و workflow؛ نسخه‌بندی، زمان‌بندی و editorial پیچیده به تصمیم بعدی موکول شود. Website catalog: منو، صفحهٔ اصلی، بنر/اسلایدر، footer و تنظیمات محدود؛ نه ویرایش کد دلخواه.

## ۸. ماتریس نقش و عمل — رفتار هدف، نه پیاده‌سازی فعلی

| عمل | user | teacher تأییدشده | admin مجاز | owner |
|---|---|---|---|---|
| learner و یادگیری واقعی | حساب خود + enrollment | همان | همان | همان |
| teacher workspace | خیر | بله با profile و policy | فقط اگر مستقلاً teacher تأییدشده باشد | فقط اگر مستقلاً teacher تأییدشده باشد |
| admin workspace | خیر | خیر؛ teacher هرگز موجب admin نمی‌شود | بله طبق policy | بله؛ همان layout |
| ساخت و مدیریت دوره | خیر | محدودهٔ course team/own | عملیات صریحاً مجاز | عملیات صریحاً مجاز، نه تدریس خودکار |
| مقاله/پادکست معلم | خیر | فقط مجموعهٔ محتوا و محدودهٔ خود؛ انتشار تصمیم‌نشده | مدیریت مجاز طبق scope | اعطا/مدیریت طبق policy |
| اعطای admin/مدیریت مجوز ادمین | خیر | خیر | خیر در نسخهٔ اول | بله با محافظت و audit |
| اعطای مجموعهٔ محتوای معلم | خیر | خیر | فقط واگذاری صریحاً مجاز | بله با audit |
| preview مدیریتی دوره | خیر | مطابق policy مالک/تیم | فقط مجاز؛ بدون enrollment/progress | فقط مجاز؛ بدون enrollment/progress |

## ۹. مراحل و معیار پایان

0. ممیزی و scope: تطبیق اسناد قدیمی، ماتریس مجوز، تأیید کاربر و طراحی ریسک. پایان: محدوده و سناریوهای اولین برش مصوب.
1. مجوز + admin حداقلی: catalog و role/grant و audit واقعی، Owner admin را اضافه/حذف و مجوزهای مصوب را روشن/خاموش کند. پایان: API، UI، DB، audit و تست لغو با توکن قدیمی کار کنند.
2. workspace + switcher: سه layout مشترک و منوی سرورمحور با route guard تجربه‌ای و کنترل مستقل API. پایان: نقش‌های ترکیبی، reload، موبایل، tabها و منع teacher از admin تست شوند.
3. teacher profile: درخواست/تأیید/تعلیق با reviewer مجاز، audit و profile مستقل. پایان: تغییر وضعیت بلافاصله بر policy مؤثر باشد.
4. اولین دوره: teacher draft/section/lesson و ارسال، staff review و preview؛ learner enrollment و مطالعه/پیشرفت مستقل. پایان: برش واقعی انتهابه‌انتها و جدایی preview از دادهٔ واقعی اثبات شود.
5. CMS مقاله و مجوز محتوای معلم: اعطا/لغو، محتوای خود، انتشار مطابق تصمیم. پایان: UI/API/DB، ownership، صفحات عمومی و audit با تست مثبت و منفی.
6. پادکست و media، سپس صفحات و مدیریت سایت هرکدام برش مستقل با محدودیت فایل و lifecycle. پایان: ذخیره، نمایش، مجوز و خطا/پاک‌سازی همان برش تست شود.
7. commerce، reports، support و assessment بنا به scope تصویب‌شده و هرکدام مستقل. پایان: ادعای آمادگی منوط به عملکرد و تست واقعی سرویس‌های وابسته باشد.

معیار مشترک هر برش: طراحی، migration و backup plan، API، authorization و object-level tests، UI واکنش‌گرا، دادهٔ پایدار، خطاهای صریح، audit مربوط، واحد/HTTP و آزمون DB و browser در محیط مجاز، مستندات و مشخص‌کردن وابستگی‌های خارجی. اگر تست واقعی اجرا نشد، وضعیت «نیازمند تست واقعی» است نه کامل عملیاتی. از framework تست جدید بدون تأیید استفاده نشود.

## ۱۰. سؤالاتی که پیش از توسعهٔ بزرگ باید پاسخ داده شوند

1. از فهرست MVP کدام قابلیت‌ها بماند؟ ۲. چه چیزی حذف یا به آینده منتقل شود؟ ۳. چه قابلیت دیگری اضافه شود؟
4. چه نیازی در LMS جا مانده؟ ۵. چه نیازی در CMS جا مانده؟
6. معلم مجاز مقاله و پادکست را مستقیم منتشر کند یا برای تأیید ارسال کند؟ آیا این دو یک سیاست دارند؟
7. در اولین LMS آزمون ساده، تکلیف، آزمون پیشرفته، گواهی، بحث و حضور و غیاب کدام ضروری‌اند؟
8. صفحات ساختاریافتهٔ ساده کافی است یا Page Builder بصری می‌خواهید؟
9. بخش مدیریتی یا workspace دیگری لازم است؟
10. حقوق پیش‌فرض ادمین دقیقاً چیست؛ مشاهدهٔ کدام اطلاعات شخصی/مالی ممنوع یا نیازمند اجازهٔ جداست؟
11. دوره‌ها از ابتدا رایگان‌اند یا پرداخت/بازپرداخت برای MVP لازم است؟ روش دسترسی برای منابع خصوصی و staff preview چیست؟
12. عکس پروفایل و رسانه عمومی‌اند یا خصوصی؛ محل storage، بودجه/ارائه‌دهنده، پاک‌سازی و پشتیبان‌گیری چگونه تعیین می‌شود؟
13. سیاست مشاهدهٔ پیشرفت/نمره، retention و حذف/درخواست دادهٔ شخصی چیست؟
14. روند تأیید و انتشار دوره، تغییر دورهٔ منتشرشده و مالکیت دورهٔ چندمدرسه چگونه باشد؟
15. آیا push notification، اعلان ایمیلی یا پیامکی در MVP لازم است و fallback هرکدام چیست؟

## ۱۱. مبانی و محدودیت شواهد

- OWASP Authorization: deny-by-default، بررسی هر درخواست و منبع و استقلال backend از UI: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Next.js: چک layout به‌تنهایی مرز امنیت نیست، endpoint/Server Action هم باید مستقل مجاز شود: https://nextjs.org/docs/app/guides/authentication
- OWASP File Upload: allowlist، اعتبارسنجی، محدودیت، نام سمت سرور و ذخیره جدا: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- W3C WCAG 2.2: دسترسی‌پذیری، کیبورد، focus و جایگزین drag؛ هدف طراحی و تست است نه ادعای انطباق فعلی: https://www.w3.org/TR/WCAG22/
- CAST UDL 3.0: چند راه تعامل و ارائه برای کاهش موانع؛ یک چارچوب طراحی است، نه الزام ساخت همهٔ قابلیت‌ها: https://udlguidelines.cast.org/more/frequently-asked-questions/
- Freeman و همکاران، PNAS 2014، فراتحلیل یادگیری فعال در دانشگاه و رشته‌های STEM؛ نتایج مستقیماً اثبات اثربخشی یک قابلیت در پلتفرم ما نیست: https://www.pnas.org/doi/10.1073/pnas.1319030111
- Dunlosky و همکاران 2013، مرور آزمون تمرینی و تمرین فاصله‌دار؛ ایده برای آینده نه اجبار MVP یا جایگزین تصمیم محصول: https://pubmed.ncbi.nlm.nih.gov/26173288/
- Guo و همکاران، ACM 2014، مطالعهٔ تعامل ویدئو در چهار دوره edX؛ تعامل مشاهده‌شده خودبه‌خود نشانهٔ یادگیری یا قانون عمومی طول ویدئو نیست: https://dl.acm.org/doi/10.1145/2556325.2566239
- 1EdTech: LTI، OneRoster و QTI برای تبادل/هم‌کنش؛ پیاده‌سازی یا انطباق فعلاً مطرح نیست تا نیاز واقعی تأیید شود: https://www.1edtech.org/standards/details
