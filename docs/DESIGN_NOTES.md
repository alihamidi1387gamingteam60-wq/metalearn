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
The fourth game is a lightweight original Canvas flying game inspired by a side-scrolling flap mechanic, without third-party sprites or libraries. A caped potato and a winged flying elephant share the same physics and hitbox; switching mode only redraws the character and does not reset play, score or pause state. Keyboard, touch, pause, restart and optional local best-score storage are supported. The generated versioned offline shell includes the new game; it requires an earlier successful online cache installation and retains automatic navigation recovery.

The flying game is named “A hero’s flight” and displays a score 198 challenge beside the score. The challenge is display text only; the game remains score-based.

Localhost development also installs and updates the public offline game bundle after an online visit; other development hosts do not. Bundle versions include the worker script, and a new worker takes over only after a complete install. One previous public bundle is retained to allow an already-open game to load its versioned chunks. This does not cache private pages or account data and does not change permissions.

### Permission-denied game screen
Explicit administration routes denied by the existing server-side role/permission gate show the same shared four-game chooser as the offline screen, with a dashboard exit. Explicit user-list routes require the existing `users:read` grant; the administration landing remains reachable so staff can navigate to their permitted sections. A missing session and an unavailable authorization service remain distinct from a confirmed denial. The game screen is presentation only: backend authorization remains authoritative, and individual API/action errors are not treated as route denials.

### Podcast editing
The edit screen shares the creation form, supports independent audio and cover replacement, and submits the displayed revision token over authenticated, CSRF-protected endpoints. Owner publishes directly; staff edits are queued, with the author and submitting editor excluded from reviewing them. A pending revision blocks every new edit, including Owner edits. The independent `podcasts:edit-others` grant authorizes editing other authors’ published podcasts; `podcasts:update`, `podcasts:approve`, and `podcasts:delete` remain independent. An administrator can access their own published podcasts for editing without an additional podcast grant; the backend rechecks session, ownership, grants and revision state in each transaction.

Approving an edit replaces the public revision only after validation and commit. Rejection retains the public revision. Post-commit media cleanup checks references and uses the deletion journal; failures are reported, not automatically retried, and database and filesystem changes are not atomic. Uncertain commits preserve new media for reconciliation. Existing retained media and the media submitted for approval are checked for availability; the cover check confirms a WebP header, not a full image decode.

Migration `0019_workable_madripoor` adds the working-copy submitter and backfills pending authors. It has **not** been applied to a real database; deployment requires coordinated migration and backup. Mocked transaction, HTTP and UI tests do not prove real MariaDB locking, migration compatibility or concurrency. An opt-in integration test targets an explicitly configured empty disposable MariaDB only; it has not been run in this environment. No real database was modified.

### Review queue and administrator ordering
Pending podcast submissions, including edits of older publications, are ordered by the current submitted revision creation time and podcast ID. Both creation and editing insert a new immutable revision when submitting. This avoids older mixed UTC and session-local `submitted_at` values; the list and cursor use the same ordering key. The list and queue count continue to exclude both the author and submitter from reviewing their own work; an eligible Owner or a different administrator with `podcasts:approve` must review it. Author and submitter exclusions can leave no eligible reviewer when only those accounts exist. This intentionally preserves the existing review policy and does not grant or change permissions. Queue pagination uses the same ordering key.

Owner and authorized staff rosters use appointment time and ID descending with a shared keyset cursor, so newly appointed admins appear first without breaking ties or exposing permission counts to staff. Existing in-memory cursors from the old UUID order must be refreshed. The cursor change does not alter authorization or the database schema.

### Podcast review comparison
For a pending edit with an existing publication, the reviewer can switch between published and proposed versions, with changed text, tags, related items, audio and cover identified. The metadata comparison and both revision-bound media reads recheck the existing working-copy access policy and pending revision within transactions; they do not expose storage keys or add grants. New unpublished submissions have no before version. The text diff uses a bounded token LCS with a whole-field fallback for large inputs. No schema or migration changes were made; database integration remains unverified against a live MariaDB.

### Personal pending edit comparison
The upload view lists authored work and pending edits submitted by the current administrator, ordered by submitted revision creation time and podcast ID, and labels edits separately. Pending detail supplies a comparison revision token independently of the review-action token, so the author or submitting editor can see the same before/after comparison while still being unable to approve or reject their own submission. The working-list and detail endpoints continue to revalidate the existing `podcasts:update` access and active session; no new grant or schema change was added. MariaDB integration remains opt-in and has not been run against a real database.

Podcast comparison changes use red and green text without coloured highlight backgrounds or comparison borders; existing labels and signs remain to convey meaning beyond colour. This presentation-only change does not affect access or review behavior.

The create and edit paths previously stored `submitted_at` using different SQL clocks (`CURRENT_TIMESTAMP` versus `UTC_TIMESTAMP`). The edit path now uses the same session clock as creation and as the revision timestamp. Existing timestamps are not rewritten; ordering uses the revision timestamp. This assumes submitted revisions are created when submitted, as in the current workflows; legacy drafts resubmitted without a new revision or past database time-zone changes need separate verification. The disposable MariaDB test covers contradictory submitted timestamps and pagination but has not been run here. No production database or migration was changed.

### Creator notifications inbox
The old podcast-specific review-message widgets and endpoint were removed. The shared `/admin/notifications` inbox consumes existing `notifications` and `notification_recipients` rows through `/api/v1/notifications`, with seven-item keyset pagination, no caching, and no read/seen timestamps. Eligible staff see public broadcasts and targeted notifications they sent or received. The Owner sees every notification, including private notices between other people. The server rechecks the active session and current Owner, admin or teacher role on every list request; ordinary users are denied even if they have a recipient row. Podcast rejection still writes its existing targeted notices. Only management navigation links to the inbox; no podcast or notification-read grant is required for administrators. Legacy dashboard URLs redirect to the management route. The teacher workspace does not exist yet, so teacher inbox UI access awaits that workspace; the shared backend retains teacher eligibility and targeted notices. The application currently has no independent article-author/content-creator role, so future roles must be deliberately added to both the backend eligibility policy and navigation once their authorization model exists. No migration or database change was made. Disposable MariaDB integration coverage has been added but not run here.

### Public notifications
Owner and active admins holding the existing, independently delegated `notifications:send` permission can create a public notification. This activates that previously catalogued capability; it remains absent from default admin permissions. The server rechecks the live session, role and grant under transaction locks, and the POST requires CSRF. Public notices are visible to Owner and all current and future admins and teachers, but never to ordinary users; targeted rejection notices are visible only to their sender, recipients and the Owner. Public and targeted records are returned together newest-first, with cursor pagination. The creating user is snapshotted as sender. No automatic retry is used for uncertain writes.

To keep compatibility with the existing migration without database changes, a versioned JSON envelope containing title and body is stored only in the existing `message` column for new public notifications. Existing targeted notifications and legacy public plain-text messages remain readable without conversion. No migration was generated or applied. The integration test is opt-in for an empty disposable MariaDB and has not been run here.

### Notification details and permanent deletion

The staff inbox lists only the notification title and sender; its detail page shows the full message and timestamp. Legacy targeted messages retain their original body and use a generic title. The same visibility policy applies to list, detail and delete: a targeted notice is visible to its sender and recipients, and to the Owner; unrelated non-Owner staff cannot view or delete it. An Owner, or an active admin explicitly granted the independent `notifications:delete` permission, may permanently delete a notification they can access for all its recipients; sending permission does not grant deletion. Deletion requires typed confirmation and CSRF protection, rechecks live authorization in a transaction, and relies on the existing recipient foreign-key cascade. There is no read/seen tracking or schema change.

Broadcast composition uses a modal requiring the exact word «تایید» before sending. The inbox also offers permanent deletion beside each visible row when the server reports `canDelete`; the DELETE endpoint still rechecks the live independent grant, notification visibility and CSRF, and requires its own typed confirmation. A successful deletion refreshes the inbox from its first page.

Management notification details reuse the shared compact-card hover sheen and management-card lower-left rings and upper-right halo. The sheen is disabled for reduced-motion and touch-only hover environments; all notification endpoints continue to authorize the current session and role independently of UI navigation.

The sender of a private rejection keeps access to that notice even if the review grant is later revoked, provided the account and eligible staff role remain active. Rejecting new podcast submissions still requires live `podcasts:approve` authorization (or Owner authority) and cannot be used for self-review. This visibility policy uses existing sender and recipient data and requires no migration.

The notification tab sits with the enabled management navigation items. Private notification details show all currently recorded recipients by current display name, including notices with multiple recipients; account IDs are not displayed; public broadcasts do not enumerate recipients. Identities are fetched only after the notification visibility check, and no contact information is exposed. Recipient names are live rather than historical snapshots, and deleting an account removes its recipient record under the existing deletion policy. No schema changes are required.

When the Owner explicitly adds one or more permissions to an existing admin, one private notification lists only the newly added permission keys. Its single recipient is that admin and its sender is the verified Owner; normal private-notification visibility also allows the Owner to see it. Unchanged saves, removals alone, and the automatic defaults on appointment do not create this notice. Permission changes, audit, notification and recipient are written in one transaction; a failed notification rolls the change back. A versioned private-message envelope provides a title while retaining old plain targeted notifications unchanged. Podcast rejection uses the same transactional targeted-notification writer. No new notification-send grant, schema change, or migration is required.
