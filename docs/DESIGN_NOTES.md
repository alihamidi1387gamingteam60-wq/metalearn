# دستورالعمل طراحی این پروژه

- زیرساخت رسمی پروژه Next.js App Router + React + TypeScript + Tailwind است؛ UI در `src/components` و منطق ویژگی‌ها در `src/features` بماند.
- افکت‌ها و بهبودهای بصری خلاقانه مجاز هستند و می‌توان آن‌ها را خودکار اضافه کرد.
- متن جدیدِ بی‌دلیل، به‌خصوص وسط صفحه، اضافه نشود.
- افکت سراسری Cursor Ring Field باید زیر محتوای همهٔ بخش‌ها و صفحه‌های بعدی پروژه باقی بماند.
- افکت ASCII Rain در کل صفحه و تا انتهای اسکرول اجرا شود (یک canvas ثابت پشت همهٔ بخش‌ها؛ پایین‌تر از هدر کم‌رنگ‌تر تا متن خوانا بماند)؛ رنگ سر و دنبالهٔ آن باید با تم انتخابی هماهنگ و هنگام تعویض تم به‌روز شود.
- شعاع حلقهٔ Cursor Ring کوچک و کنترل‌شده بماند.
- افکت Glitch تیتر هر ۲ ثانیه اجرا شود، بدون تغییر ترتیب تایپ یا رنگ متنِ وابسته به پالت.
- پنج تم اصلی سایت دقیقاً «Glacier Nebula»، «Emerald Aurora»، «Violet Supernova»، «Solar Rift» و «Crimson Plasma» باشند و گرادینت/افکت‌ها از رنگ همان تم پیروی کنند؛ برچسب آموزشی سفید خالص بماند.
- هدر: متن تایپی/Glitch فعلی حفظ شود؛ جستجوی دوره‌ها زیر آن بازشوی مرکزی داشته باشد. تا وقتی عنوان واقعی دوره‌ای داده نشده، نتیجهٔ ساختگی نمایش داده نشود.
- زیر جستجو سه آمار با آیکون و شمارش از صفر تا ۱۷ دوره، ۱۵۵٬۰۰۰ دانشجو و +۱٬۰۰۰ ساعت آموزش نمایش داده شوند.
- سکشن «درباره من»: کرهٔ تعاملی سمت چپ حدود ۳۵٪ و متن فقط دربارهٔ اطلاعات/علایق بیان‌شدهٔ کاربر در سمت راست.
- کره در هاور اجزا را با کشیدگی بسیار قوی و ژله‌ای به سمت نشانگر بیرون از سطح کره جذب کند؛ از هایلایتِ مثلث پررنگ استفاده نشود.
- Spotlight متن سمت راست کوچک و کم‌دامنه بماند؛ ماژول برای استفادهٔ مجدد نگه داشته شود.
- بخش‌های نمونه می‌توانند اسکلت بصریِ ساختگی داشته باشند؛ متن بی‌دلیل اضافه نشود.
- از منابع بیرونیِ رندر-بلاک‌کننده و حلقه‌های انیمیشن پرهزینه دوری شود تا لود اولیه روان بماند.
- ناوبری نقطه‌ای بخش‌ها: ثابت در لبهٔ انتهایی پنجره (فارسی: راست، انگلیسی: چپ). نقطهٔ روشن همیشه بخشی است که بیشترِ پنجره را پر کرده؛ به‌محض رسیدن اسکرول به «درباره من» نقطه‌ها از همان سمت وارد می‌شوند و نقطهٔ «درباره من» روشن است. زیر ۱۰۲۴ پیکسل اصلاً وجود ندارد. نوبار خودِ هدر برای صفحه‌های دیگر حفظ شود.
- هیچ متن، کارت یا المانی در صفحهٔ اصلی از ابتدا دیده نشود: با `data-reveal` هنگام رسیدن اسکرول از کنار و پشت‌سرهم وارد شود، با دور شدن برود و با برگشتن دوباره بیاید.
- قابلیت‌هایی که دوباره لازم می‌شوند (اسلایدر، کارت دوره، ناوبری نقطه‌ای، Scroll Reveal، عنوان بخش، آیکون شیشه‌ای، داک شناور) مستقل و قابل استفادهٔ مجدد نوشته شوند؛ نه همه‌چیز، فقط آنچه می‌دانیم دوباره لازم می‌شود.
- رنگ قیمت نهایی، «رایگان»، نشان درصد و برچسب «تخفیف» در کارت دوره سبزِ ثابت نباشد و از رنگ تم فعال (`--accent`) پیروی کند.
- فونت‌ها: متن‌ها، منو، دکمه‌ها، عنوان و توضیح دوره‌ها با Noto Kufi Arabic (رایگان، OFL؛ جایگزین فونت پولی «مربع»). عنوان اصلی هر بخش و تیتر تایپی بالای هدر با Estedad. هر جا عدد هست با Vazir. کد پنجرهٔ هدر (monospace) دست‌نخورده بماند. نام فونت‌ها فقط در بالای `globals.css` بیاید.
- کارت دوره با `@container` به عرض خودش واکنش نشان دهد (نه عرض صفحه) تا ردیف دانشجو و قیمت در هر عرضی داخل کارت بماند.
- عنوان هر بخش با `<SectionTitle>`: کلمهٔ اول به رنگ اصلی تم فعال؛ زیر همان کلمه خطی مثل موشک از حرف اول تا انتهای کلمه کشیده و محو می‌شود و هر ۳ ثانیه تکرار می‌شود. عنوان‌ها: «درباره من»، «محبوب‌ترین دوره‌ها»، «دسته‌بندی دوره‌ها».
- دکمه‌های زبان و تم در هدر نیستند: داخل کشوی چرخ‌دندهٔ شناور (`SiteSettings`) در گوشهٔ پایین (فارسی: چپ، انگلیسی: راست) قرار دارند. چرخ‌دنده از ابتدا ثابت است، آرام بالا و پایین می‌رود و می‌چرخد و با هاور کشوی کوچکی بالای آن باز می‌شود.
- جای قبلی آن دکمه‌ها در هدر: آیکون سبد خرید و دکمهٔ «ورود | ثبت نام» با هاور جذاب.
- آیکون‌های سبد خرید، چرخ‌دنده و مشابه با `<Icon>` و به سبک خطی ساده، مثل بقیهٔ آیکون‌های سایت باشند (سبک شیشه‌ای کنار گذاشته شد) و از رنگ تم پیروی کنند.
- عنوان تایپ‌شوندهٔ بالای صفحه سه جمله است (`features/hero/typewriter-glitch.js`)، هر کدام با علامت تعجب (نه علامت سؤال)؛ زیر آن خط ثابت «همه در آکادمی متا لرن» (`.hero-tagline`) می‌آید. هر جمله دقیقاً دو خط است (شکست خط داخل خود جمله) و همهٔ جمله‌ها یک اندازه دارند، تا خط ثابت هیچ‌وقت زیر یک خط خالی نماند.
- فاصلهٔ عمودی: هدر و همهٔ بخش‌ها از بالا و پایین دقیقاً یک فاصلهٔ یکسان دارند (`--section-space` در بالای `globals.css`). هیچ بخشی `min-height`، مارجین یا پدینگ عمودی اختصاصی نگیرد؛ این قانون جایگزین «بدون فاصله بودن بخش دوره‌ها» است.
- این ترجیح‌ها در تغییرات بعدی همین پروژه رعایت شوند.
- چرخ‌دندهٔ تنظیمات و نقطه‌های ناوبری به لبهٔ کانتینر صفحه (`--page-container`، ۱۲۱۰ پیکسل) می‌چسبند، نه لبهٔ پنجره؛ با زوم‌اوت یا نمایشگر خیلی عریض از محتوا دور نمی‌شوند.
- امضای کنار لوگو به‌طور کامل حذف شده است (فقط کاشی لوگو مانده) و نباید برگردد. هیچ فایل پایتونی هم در پروژه نیست و نباید اضافه شود.
- ساختار پوشه‌ها: `app` فقط مسیرها (اجزای مخصوص یک صفحه در `_components`)، `components` رابط مشترک، `features` هر بخش محصول با کامپوننت و داده و رفتارش، `config`، `hooks`، `lib`. فایل جدید طبق جدول README جا می‌گیرد.
- دکمهٔ «ورود | ثبت نام»: هنگام هاور پس‌زمینه رنگ تم و متن تیره (رنگ پس‌زمینهٔ صفحه) است. کشوی تنظیمات: زبان بالای رنگ‌بندی، و حروف EN/FA زیر آیکون کره؛ کشو هم‌عرض دکمهٔ رنگ‌بندی. نقطهٔ «خانه» در ناوبری نقطه‌ای دقیقاً مثل بقیهٔ نقطه‌هاست.
- تم‌های رنگی فقط همین چهار تا هستند و از لوگوی زبان‌ها گرفته شده‌اند: JavaScript، TypeScript، Python، Go. هر تم فقط دو رنگ دارد (اصلی و ثانویه) به‌اضافهٔ پس‌زمینهٔ تیرهٔ هم‌خانواده؛ همه در `features/theme/themes.ts`. تم‌های قبلی و انتخاب رنگ دلخواه حذف شده‌اند و نباید برگردند.
- عنوان تایپ‌شوندهٔ بالای صفحه یک‌رنگ است (رنگ اصلی تم)، بدون گرادیان.
- بالای صفحه فشرده و مینیمال است: آمار (دوره، دانشجو، ساعت) در دسکتاپ یک ردیف افقیِ آیکون + عدد + برچسب است، نه سه ستون بلند؛ عنوان، خط ثابت و کادر جست‌وجو کمی کوچک‌ترند (`features/hero/hero-copy.css`). در موبایل آمار همان چیدمان ستونی قبلی را دارد.
- کارت دوره مینیمال است (شبیه کارت‌های سبزلرن): سطح تخت بدون گرادیان و سایهٔ سنگین، گوشهٔ ۱۴ پیکسل، متن و آیکون‌های کوچک‌تر؛ ساختار همان است. همهٔ اندازه‌ها و رنگ‌ها توکن‌های `--course-card-*` بالای `course-card.css` هستند و هر باکس دوره در هر جای سایت فقط از `CourseCard` ساخته می‌شود تا استایل همه یکی بماند. در دسکتاپ چهار کارت در یک ردیف، لپ‌تاپ کوچک سه، تبلت دو، موبایل یکی.

### Workspace side navigation
The dashboard and administration workspaces use the same sticky sidebar on viewports at least 761px wide. Its height is limited to the viewport with internal scrolling; narrower layouts retain the collapsible, in-flow menu. This is presentation only and does not change authorization.

### Offline and 404 games: hippo runner
The shared error/offline game chooser also offers an original lightweight pixel-art hippo runner: a hippo and rider jump together over obstacles. Its Canvas drawing and game logic are local and do not copy third-party code or assets. Keyboard, touch, pause, best-score storage and visibility pausing are supported; storage is optional. The versioned offline bundle includes the game and recovery remains automatic. No account data or private page is cached for this feature.

The hippo runner's mode button changes only the pixel drawing between the rider and the person carrying the hippo. It works while playing or paused without resetting the game, and the score challenge is displayed beside the game stats; neither mode changes collision or difficulty.

The 404 introduction invites visitors to the game room; the hippo runner challenge text refers to stage 219. This is display text only and does not add stages or change scoring.

### A hero’s flight on error and offline screens
The fourth game is a lightweight original Canvas flying game inspired by a side-scrolling flap mechanic, without third-party sprites or libraries. A caped potato and a flying zebra share the same physics and hitbox; switching mode only redraws the character and does not reset play, score or pause state. Keyboard, touch, pause, restart and optional local best-score storage are supported. The generated versioned offline shell includes the new game; it requires an earlier successful online cache installation and retains automatic navigation recovery.

The flying game is named “A hero’s flight” and displays the stage 198 challenge beside the score. The challenge is display text only; the game remains score-based.

Localhost development also installs and updates the public offline game bundle after an online visit; other development hosts do not. Bundle versions include the worker script, and a new worker takes over only after a complete install. One previous public bundle is retained to allow an already-open game to load its versioned chunks. This does not cache private pages or account data and does not change permissions.

### Permission-denied game screen
Explicit administration routes denied by the existing server-side role/permission gate show the same shared four-game chooser as the offline screen, with a dashboard exit. Explicit user-list routes require the existing `users:read` grant; the administration landing remains reachable so staff can navigate to their permitted sections. A missing session and an unavailable authorization service remain distinct from a confirmed denial. The game screen is presentation only: backend authorization remains authoritative, and individual API/action errors are not treated as route denials.

### Podcast editing — groundwork only, not yet available
A pending edit must not be replaced by a new request, including one from Owner. The edit policy contract is isolated and is **not** an authorization boundary or a wired feature. The eventual write service must revalidate active session, ownership and the separate edit-others grant under transaction locks; persist the submitting editor separately from the author; prevent both author and submitter from reviewing the submission; reject stale revisions; retain the published revision until approval; and safely handle shared media, post-commit cleanup and uncertain commits. The edit grant is not yet in the permission catalog. Routes, UI, submission, review and cleanup integration remain to be implemented and verified against MariaDB before this feature can be considered complete.

Revision insertion now has a shared transaction-scoped repository primitive for create and future edit, with published-related validation before writes and self-reference rejection. It does not expose an edit endpoint or change publication behavior. Recording the editor and managing deletion of their pending edits, the new grant, media replacement and cleanup still require coordinated implementation; no database migration was executed.

Migration `0019_workable_madripoor` prepares a nullable working-copy submitter reference and backfills the authors of existing pending submissions. It has not been applied to a real database, and the existing review and submission paths now write or enforce this field; it does not enable editing. Running the updated backend requires the migration to be applied separately after coordination. A shared transactional deletion primitive now removes an unpublished working revision while retaining its publication, for the rejection path and future account-deletion/edit workflows. Account deletion removes an editor’s pending revisions on others’ podcasts while preserving the published podcast, journaling media cleanup as with other removals.

The internal `podcast-edit-service` is groundwork only and is not reachable by an HTTP route. It locks the current publication and working copy, checks the live actor and edit grant, rejects concurrent or stale edits, and creates a pending revision for an admin or updates the Owner publication. It assumes any replacement media is already trusted server-side; it must not be exposed directly to request-supplied storage keys. Before enabling it, integrate validated intake and cleanup, verify existing and replacement media, add the permission to the live catalog, complete the UI and exercise real concurrent MariaDB transactions. Approval of an edit now retires its superseded revision transactionally, journals media before commit, and reports post-commit cleanup failure. The existing media cleanup remains best-effort and is not atomic with the database.

The internal edit intake can stage audio and cover independently, preserving unchanged files and cleaning newly staged media on a definite transaction rollback; on uncertain commit it keeps the files for reconciliation. Audio and cover storage primitives are shared with creation, and the edit intake is still not exposed as an HTTP endpoint. A live authenticated, rate-limited route, editing screen and action button, independent grant integration, media-existence checks and MariaDB concurrency tests are still required before enabling the feature.

The internal editor can now load a sanitized edit snapshot after locking and rechecking the actor, ownership/delegated permission and pending state. Its revision token supports stale-edit detection; it deliberately omits storage keys. This is still not exposed to HTTP and does not by itself enable editing.
