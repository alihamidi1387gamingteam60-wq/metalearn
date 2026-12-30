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
- کره در هاور اجزا را با کشیدگی بسیار قوی و ژله‌ای به سمت نشانگر بیرون از سطح کره جذب کند؛ از هایلایتِ مثلث پررنگ استفاده نشود.
- Spotlight متن سمت راست کوچک و کم‌دامنه بماند؛ ماژول برای استفادهٔ مجدد نگه داشته شود.
- بخش‌های نمونه می‌توانند اسکلت بصریِ ساختگی داشته باشند؛ متن بی‌دلیل اضافه نشود.
- از منابع بیرونیِ رندر-بلاک‌کننده و حلقه‌های انیمیشن پرهزینه دوری شود تا لود اولیه روان بماند.
- ناوبری نقطه‌ای بخش‌ها: ثابت در لبهٔ انتهایی پنجره (فارسی: راست، انگلیسی: چپ). نقطهٔ روشن همیشه بخشی است که بیشترِ پنجره را پر کرده؛ پس از خروج از بخش آغازین نقطه‌ها از همان سمت وارد می‌شوند و نقطهٔ بخش جاری روشن است. زیر ۱۰۲۴ پیکسل اصلاً وجود ندارد. نوبار خودِ هدر برای صفحه‌های دیگر حفظ شود.
- هیچ متن، کارت یا المانی در صفحهٔ اصلی از ابتدا دیده نشود: با `data-reveal` هنگام رسیدن اسکرول از کنار و پشت‌سرهم وارد شود، با دور شدن برود و با برگشتن دوباره بیاید.
- قابلیت‌هایی که دوباره لازم می‌شوند (اسلایدر، کارت دوره، ناوبری نقطه‌ای، Scroll Reveal، عنوان بخش، آیکون شیشه‌ای، داک شناور) مستقل و قابل استفادهٔ مجدد نوشته شوند؛ نه همه‌چیز، فقط آنچه می‌دانیم دوباره لازم می‌شود.
- رنگ قیمت نهایی، «رایگان»، نشان درصد و برچسب «تخفیف» در کارت دوره سبزِ ثابت نباشد و از رنگ تم فعال (`--accent`) پیروی کند.
- فونت‌ها: متن‌ها، منو، دکمه‌ها، عنوان و توضیح دوره‌ها با Noto Kufi Arabic (رایگان، OFL؛ جایگزین فونت پولی «مربع»). عنوان اصلی هر بخش و تیتر تایپی بالای هدر با Estedad. هر جا عدد هست با Vazir. کد پنجرهٔ هدر (monospace) دست‌نخورده بماند. نام فونت‌ها فقط در بالای `globals.css` بیاید.
- کارت دوره با `@container` به عرض خودش واکنش نشان دهد (نه عرض صفحه) تا ردیف دانشجو و قیمت در هر عرضی داخل کارت بماند.
- عنوان هر بخش با `<SectionTitle>`: کلمهٔ اول به رنگ اصلی تم فعال؛ زیر همان کلمه خطی مثل موشک از حرف اول تا انتهای کلمه کشیده و محو می‌شود و هر ۳ ثانیه تکرار می‌شود. عنوان‌ها شامل «محبوب‌ترین دوره‌ها» و «دسته‌بندی دوره‌ها» هستند.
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
The old podcast-specific review-message widgets and endpoint were removed. The shared `/admin/notifications` inbox consumes existing `notifications` and `notification_recipients` rows through `/api/v1/notifications`, with seven-item keyset pagination and no caching. Eligible staff see public broadcasts and targeted notifications they sent or received. The Owner sees every notification, including private notices between other people. The server rechecks the active session and current Owner, admin or teacher role on every list request; ordinary users are denied even if they have a recipient row. Podcast rejection still writes its existing targeted notices. Only management navigation links to the inbox; no podcast or notification-read grant is required for administrators. Legacy dashboard URLs redirect to the management route. The teacher workspace does not exist yet, so teacher inbox UI access awaits that workspace; the shared backend retains teacher eligibility and targeted notices. The application currently has no independent article-author/content-creator role, so future roles must be deliberately added to both the backend eligibility policy and navigation once their authorization model exists. The initial inbox required no migration. Disposable MariaDB integration coverage has been added but not run here.

### Public notifications
Owner and active admins holding the existing, independently delegated `notifications:send` permission can create a public notification. This activates that previously catalogued capability; it remains absent from default admin permissions. The server rechecks the live session, role and grant under transaction locks, and the POST requires CSRF. Public notices are visible to Owner and all current and future admins and teachers, but never to ordinary users; targeted rejection notices are visible only to their sender, recipients and the Owner. Public and targeted records are returned together newest-first, with cursor pagination. The creating user is snapshotted as sender. No automatic retry is used for uncertain writes.

To keep compatibility with the existing migration without database changes, a versioned JSON envelope containing title and body is stored only in the existing `message` column for new public notifications. Existing targeted notifications and legacy public plain-text messages remain readable without conversion. No migration was generated or applied. The integration test is opt-in for an empty disposable MariaDB and has not been run here.

### Notification details and permanent deletion

The staff inbox lists only the notification title and sender; its detail page shows the full message and timestamp. Legacy targeted messages retain their original body and use a generic title. The same visibility policy applies to list, detail and delete: a targeted notice is visible to its sender and recipients, and to the Owner; unrelated non-Owner staff cannot view or delete it. An Owner, or an active admin explicitly granted the independent `notifications:delete` permission, may permanently delete a notification they can access for all its recipients; sending permission does not grant deletion. Deletion requires typed confirmation and CSRF protection, rechecks live authorization in a transaction, and relies on the existing recipient foreign-key cascade. Read tracking is described in the later notification-read section below.

Broadcast composition uses a modal requiring the exact word «تایید» before sending. The inbox also offers permanent deletion beside each visible row when the server reports `canDelete`; the DELETE endpoint still rechecks the live independent grant, notification visibility and CSRF, and requires its own typed confirmation. A successful deletion refreshes the inbox from its first page.

Management notification details reuse the shared compact-card hover sheen and management-card lower-left rings and upper-right halo. The sheen is disabled for reduced-motion and touch-only hover environments; all notification endpoints continue to authorize the current session and role independently of UI navigation.

The sender of a private rejection keeps access to that notice even if the review grant is later revoked, provided the account and eligible staff role remain active. Rejecting new podcast submissions still requires live `podcasts:approve` authorization (or Owner authority) and cannot be used for self-review. This visibility policy uses existing sender and recipient data and requires no migration.

The notification tab sits with the enabled management navigation items. Private notification details show all currently recorded recipients by current display name, including notices with multiple recipients; account IDs are not displayed; public broadcasts do not enumerate recipients. Identities are fetched only after the notification visibility check, and no contact information is exposed. Recipient names are live rather than historical snapshots, and deleting an account removes its recipient record under the existing deletion policy. No schema changes are required.

When the Owner explicitly adds one or more permissions to an existing admin, one private notification lists only the newly added permission keys. Its single recipient is that admin and its sender is the verified Owner; normal private-notification visibility also allows the Owner to see it. Unchanged saves, removals alone, and the automatic defaults on appointment do not create this notice. Permission changes, audit, notification and recipient are written in one transaction; a failed notification rolls the change back. A versioned private-message envelope provides a title while retaining old plain targeted notifications unchanged. Podcast rejection uses the same transactional targeted-notification writer. No new notification-send grant, schema change, or migration is required.

Podcast media streaming keeps the opened FileHandle alive through an awaited stream pipeline and closes it explicitly in `finally`. Client disconnects before open/stat completes, invalid ranges, setup errors, read errors and aborted streams are handled without leaving a descriptor for garbage collection. The shared streaming path is used by public and authorized management/review media; its access checks and range behavior remain unchanged. Regression coverage includes deterministic disconnect races and a forced-GC rapid-disconnect child process. On Linux, the former implementation reproduced `ERR_INVALID_STATE` under Node 26.15.1; the revised implementation passed that stress test and targeted lifecycle tests under Node 22 and Node 26. Windows-specific validation remains outstanding.

### Per-account notification read state

The prepared `0020_abnormal_emma_frost.sql` migration adds `notification_reads`, keyed by notification and account with cascades on notification/account deletion; it was generated offline and has **not** been applied. All previously existing visible notices initially appear unread because no historical read state exists. Back up, stop writers, inspect existing migration history and all pending migrations before the user runs the project migration command; MariaDB DDL can partially commit. The updated inbox needs this migration before deployment.

The admin sidebar shows the current account’s unread total, refreshing on focus, local changes and every 30 seconds while visible. The first inbox page refreshes in the background on focus and every 30 seconds without interrupting users on older pages. List rows carry their own unread marker; opening a visible detail sends a CSRF-protected idempotent read mutation, and a failure is reported with retry. GET, list and sidebar visits do not mark anything read. The live Owner/admin/teacher eligibility and sender/recipient/Owner visibility policy are rechecked server-side for list, count and mark-read. The read state is per account, not per device or globally; Owner reading another person’s notice does not mark it read for that person. No new staff grant is introduced. Teacher-facing navigation still awaits the future teacher workspace. Permission-grant messages reuse the same Persian labels as the admin permission list, including older structured grant notices; the original stored message is preserved.

### Home page sample thoughts

A public front-end-only section between courses and categories shows six looping rows of original sample copy, stored in `src/features/home-testimonials/content.ts`. The previous three counters have been removed. The section has its own anchor and localized entry in the side section navigation; repeated marquee content is hidden from assistive technology and reduced-motion preferences stop the animation. No account data, API, write action or admin permission is involved; if real feedback management is built later, its own moderation and access policy must be designed. No database or migration is involved.

The home thoughts section reuses the existing about-text spotlight initializer and mask, with a synchronized decorative mirrored marquee hidden from assistive technology. The underlying six rows remain the only readable content copy; reduced-motion behavior remains shared with the existing spotlight and marquee. No permissions, API or database changes are involved.

The thoughts marquee measures each row and repeats its content enough to cover the available width before looping, including reverse rows; the spotlight mirror uses the same repeat counts. Measurements update for resizing, font loading and language changes. Duplicate sequences are hidden from assistive technology. This remains public static content with no administrative permission or database changes; real-browser visual verification is still advisable.

The six thought rows now use the same bounded responsive `section-inner` container as the other home sections. Each row moves right continuously through two identical groups, sized to cover the container, so the repeated sequence re-enters from the left without a gap; the edge fade and spotlight remain contained. Coverage includes group identity, direction, resizing and reduced motion. Public presentation only; no staff grant, API or database change. Visual validation in a real browser remains outstanding.

### Latest public metacasts on the home page

A separate home section between courses and thoughts reuses `SectionTitle`, the common bounded layout and the section-dot navigation. The public `GET /api/v1/podcasts/latest` reads at most six current publication revisions, ordered by publication timestamp and ID (republishing an edit updates that timestamp); it returns only ID, title and author's display name. The publication-date index exists; episode ranking now requires ranking all published rows before the final order. The existing public cover and audio endpoints resolve the current published revision independently on every request; no working-copy data or storage keys are exposed. The UI has loading, empty and retry states; home-page playback has been removed pending a separate public details page; it does not invent episode numbers, durations, likes or bookmarks. No migration or database write was introduced. Public viewing needs no staff grant; podcast creation, editing, review and deletion retain their existing independent backend authorization, including the self-review restriction. Public list query and UI are covered with mocks; actual MariaDB and real-browser visual/playback validation have not been run.

The latest metacasts grid now displays up to six published items in three columns on wide screens, two on medium screens and one on mobile. No permissions, schema or migration changed.

Home metacast cards now show only cover, title and author with a decorative electric-hover listen button. The button explicitly reports that the details page is unavailable and performs no navigation or audio request until that page is implemented. Existing public audio endpoint and backend policies are unchanged. No new permission or database change is involved.

Home metacasts now show a derived episode position: `ROW_NUMBER()` across all currently published podcasts ordered by their original creation time and ID, calculated before selecting the six latest publications. This is not derived from the random UUID and is not a persistent episode identifier: deleting a publication or publishing an older-created podcast can renumber entries. Pending/draft podcasts do not affect the public numbering. The query ranks all publications and therefore may require a future performance review as the catalogue grows. No migration or database writes were made. The card cover uses the shared course-card image hover treatment; the detail and author-profile links remain unimplemented. Public access and administrative grants are unchanged. Real MariaDB behavior and visual hover were not verified in a real browser.

### Persian-only controls and home theme picker

The language toggle, its event/DOM switching mechanism, dashboard controls and floating settings dock were removed. The interface now uses Persian/RTL; existing bilingual content types and translations remain as inert compatibility data, not a switchable language feature. The colour-theme button is beside the home header logo and the existing theme dialog still works from staff/dashboard controls. The metacast button uses the shared global button sheen instead of its former custom arcs. This is presentation only: no public or administrative authorization, database schema or migration changed. Automated theme/dialog and UI tests cover this change; real-browser visual and database tests were not run.

### Removal of the about section

The home about section, its navigation entries, globe renderer, canvas and section-specific styles were removed. Spotlight remains shared solely for the testimonials section and is located under `components/ui/spotlight`; this avoids breaking that independently requested effect. No permission, backend or database change.

Dashboard and management theme controls now reuse the header's three-bar palette icon, inheriting the toolbar's current text/hover colour without the header tile background. The existing theme dialog trigger, focus and permissions are unchanged; this is presentation only, with no backend or database changes.

Podcast creation and edit forms now limit titles to 150 UTF-16 code units (the browser's `maxlength` convention); the shared server-side creation/edit schema enforces the same maximum for submitted trimmed titles. Existing stored titles are not changed or truncated: if an existing title is longer, the edit form explains that it must be shortened before saving. Existing deletion confirmation still accepts up to 200 characters to support those old titles. No schema change or migration is required; Owner and independent admin podcast permissions and self-review policy are unchanged. Boundary tests cover both layers; real MariaDB was not run.

### رفع محدودیت متادیتای ویرایش پادکست
- سقف قبلی ۱۶٬۳۸۴ بایت هر فیلد multipart با سقف ۱۰٬۰۰۰ واحد UTF-16 توضیح همخوان نبود: متن فارسی معتبر پس از UTF-8 یا escape شدن JSON ممکن است بزرگ‌تر شود. با درخواست multipart واقعی شامل ۹۰۰۰ حرف فارسی، رد ۴۰۰ پیش از سرویس بازتولید و پس از اصلاح تأیید شد. سقف هر فیلد ۱۲۸ KiB و سقف بدنه پروکسی متناسب افزایش یافت؛ محدودیت ۱۰ MiB کاور، تعداد فایل‌ها و اجزا و اعتبارسنجی سرویس همچنان برقرارند. همین اصلاح برای ایجاد نیز اعمال شد.
- خطاهای شناخته‌شده ویرایش از نتیجه نامشخص تفکیک شدند؛ پاسخ گمشده/خطای ناشناخته به‌طور خودکار تکرار نمی‌شود و کاربر باید ابتدا وضعیت نسخه را بررسی کند. هنگام خطا فایل صوتی موقت مانند قبل best-effort پاک می‌شود.
- مجوزها و گردش کار تغییری نکرده‌اند: session/CSRF، قفل و بررسی مجدد مالکیت یا مجوز مستقل edit-others، نسخه مورد انتظار، جلوگیری از ویرایش هنگام بررسی و حفظ نسخه عمومی همچنان برقرار است؛ مدیا یا migration تغییر نمی‌کند. تست مسیر HTTP با سرویس mock است و جایگزین بررسی MariaDB یا محیط کاربر نیست؛ پیام عمومی قبلی به‌تنهایی علت رخداد کاربر را اثبات نمی‌کند.

### جزئیات عمومی متاکست و چیدمان کارت
- کارت‌ها عنوان و نام نویسنده را بالا، زمان واقعی صوت را کنار نام و شماره اپیزود را در پایین سمت راست دارند. زمان با metadata مرورگر از رسانه عمومی و حداکثر برای شش کارت دریافت می‌شود؛ پخش خودکار وجود ندارد و در صورت در دسترس نبودن metadata مقدار `--:--` نمایش داده می‌شود. برخی مرورگرها ممکن است برای metadata داده بیشتری دریافت کنند یا preload را به تعویق بیندازند.
- لینک عنوان، کاور و گوش دادن به `/podcasts/{episode}/{id}` می‌رود. شماره طبق تصمیم قبلی رتبه محاسبه‌شده است و ثابت نیست؛ شناسه پایدار جلوی باز شدن پادکست اشتباه پس از تغییر رتبه را می‌گیرد و نشانی با رتبه فعلی اصلاح می‌شود. جزئیات و تگ‌ها صرفاً از انتشار فعلی خوانده می‌شوند، بدون نمایش کلید رسانه، نسخه در انتظار، شناسه نویسنده یا اطلاعات خصوصی. پلیر مشترک تنها با اقدام کاربر پخش می‌کند؛ نمایش مدت به‌تنهایی پخش نیست.
- عنوان جدید در ایجاد و ویرایش حداکثر ۵۰ واحد UTF-16 است. عنوان‌های قدیمی بریده یا تغییر داده نمی‌شوند؛ برای ثبت ویرایش باید کوتاه شوند. مجوزهای ویرایش، بررسی و حذف، کنترل نشست و CSRF و محرمانگی نسخه در انتظار تغییری نکرده‌اند؛ دسترسی عمومی فقط به نسخه منتشرشده است. migration و داده موجود تغییر نکرده‌اند.

### تشخیص خطای بک‌اند
- لاگ JSON خطاهای HTTP و پاسخ‌های ۴xx/۵xx، رخدادهای انتخاب‌شده مدیریت‌شده، دو کار پاک‌سازی دوره‌ای و توقف بحرانی اضافه شد؛ ورودی استاندارد bootstrap و راهنمای عملیاتی `docs/BACKEND_LOGGING_FA.md` است. شناسه درخواست بک‌اند در پروکسی‌های اختصاصی نیز به پاسخ منتقل می‌شود. خروجی بدنه و مجوزها عوض نشده‌اند.
- لاگ از whitelist و فریم‌های فایل build استفاده می‌کند و داده درخواست، متن خطا و SQL را ثبت نمی‌کند. خطاهای بلعیده‌شده قدیمی و سایر فرایندها لزوماً stack ندارند؛ جمع‌آوری و نگهداری با زیرساخت است، نه فایل یا migration جدید. نمایش لاگ در پنل یا مجوز جدید ساخته نشده است.

### آدرس کوتاه پادکست، مدت فارسی و سقف عنوان
- آدرس عمومی `/podcasts/{slug}` است. slug کل ۱۶ بایت UUID را با base64url بدون padding در ۲۲ نویسه به‌صورت برگشت‌پذیر نمایش می‌دهد؛ این روش رمزگذاری یا کنترل دسترسی نیست. slug غیرمعتبر یا غیر canonical و UUID با نسخه/variant نامعتبر رد می‌شود. لینک قدیمی `/podcasts/{episode}/{uuid}` با شناسه ثابت به آدرس جدید هدایت می‌شود؛ جابه‌جایی رتبه نمی‌تواند محتوای متفاوتی را برای لینک باز کند. شماره اپیزود نمایشی کماکان رتبه است، نه شناسه ثابت. schema و داده تغییر نکرده‌اند.
- مدت روی کارت از metadata واقعی خوانده و با `Intl.NumberFormat('fa')`، جداکننده و آیکون ساعت مشترک نمایش داده می‌شود؛ تا دریافت یا هنگام خطا `--:--` می‌ماند و پخش خودکار ندارد. تم پیش‌فرض SSR و انتخابگر Go است و انتخاب دستی تم همچنان کار می‌کند.
- عنوان ایجاد و ویرایش حداکثر ۱۰۰ واحد UTF-16 است؛ عنوان قدیمی طولانی قطع نمی‌شود و برای ثبت ویرایش باید کوتاه شود. endpoint عمومی، media و مجوزهای session/مالکیت/بررسی/حذف تغییر نکرده‌اند؛ UUID یا slug نباید مجوز تلقی شوند. آزمایش DB واقعی یا بررسی بصری مرورگر از تست خودکار نتیجه‌گیری نمی‌شود.

### رفع برخورد محدودکننده ویرایش پادکست
- لاگ `POST /admin/podcasts/edit/:value` با ۴۲۹ در کد مسیر ویرایش ناشی از محدودکننده است. پیش‌تر stage، ثبت اولیه و ویرایش همگی کلید `podcast-upload-user` با ۱۲ درخواست در یک ساعت به ازای حساب داشتند: یک فایل و ثبتش دو بار شمارش می‌شد و تلاش‌های پس از preflight، حتی ورودی معیوب، نیز سهمیه مشترک را مصرف می‌کردند. لاگ به‌تنهایی تعداد یا ترکیب درخواست‌های قبلی کاربر را نشان نمی‌دهد.
- سقف‌ها به تفکیک stage و create هرکدام ۱۲ در ساعت و edit برابر ۳۰ در ۱۰ دقیقه برای هر حساب هستند؛ شمارنده‌ها همچنان با قفل تراکنشی و کلید HMAC در جدول فعلی و با پنجره ثابت اجرا می‌شوند. شمارنده قدیمی برای stage حفظ شده و ایجاد و ویرایش scope مستقل دارند؛ محدودکننده حذف نشده است. تعداد و اندازه قطعات، CSRF، نشست، کنترل هدف و مجوز و بررسی مجدد تراکنشی ثابت مانده‌اند. در edit ابتدا ظرفیت پردازش رزرو می‌شود تا پاسخ BUSY سهمیه مصرف نکند؛ preflight مجوز و نسخه در انتظار را بدون query تگ و مرتبط چک می‌کند. تلاش‌های malformed که پس از preflight به parser می‌رسند همچنان شمرده می‌شوند تا محدودیت قابل دورزدن نباشد.
- پاسخ ۴۲۹ ویرایش اکنون کد RATE_LIMITED و Retry-After تا پایان پنجره دارد؛ proxy آن را عبور می‌دهد، UI زمان تقریبی را اعلام می‌کند و فقط برای پاسخ صریح قبل از claim فایل صوتی موقت را برای تلاش دستی نگه می‌دارد. نتیجه نامشخص همچنان تکرار خودکار یا حذف محتوای منتشرشده ندارد. فایل موقت بعد از خروج یا اتمام اعتبار مانند قبل پاک می‌شود.
- هیچ migration یا پاک‌سازی رکورد واقعی انجام نشده است. تست مسیر HTTP با limiter واقعی و pool شبیه‌سازی‌شده، مرز سهمیه، جدایی scope، انکار مجوز و حفظ فایل موقت انجام شد؛ هم‌زمانی و زمان در MariaDB واقعی تأیید نشده‌اند. خطای `GET /access/:value` یک درخواست ۴۰۳ جداگانه است و مسیر واقعی آن در لاگ حریم‌خصوصی ماسک شده؛ از این لاگ نمی‌توان منشأ یا ارتباط آن با edit را قطعی دانست.
- برای تشخیص رخدادهای بعدی access، نام‌های ثابت `staff`، `catalog` و `candidates` به allowlist مسیر لاگ اضافه شدند؛ مقادیر پارامتر و query همچنان ماسک می‌مانند. این تغییر علت ۴۰۳ گذشته را مشخص نمی‌کند و هیچ مجوزی نمی‌دهد.

### بخش کناری جزئیات عمومی پادکست
- صفحه عمومی در دسکتاپ به ستون اصلی ۴ سهم و ستون کناری ۱ سهم تقسیم شد؛ ستون کناری در دسکتاپ `fixed` با سقف ارتفاع و امکان اسکرول است و در عرض‌های کوچک به چیدمان عادی responsive تبدیل می‌شود. بخش اصلی، توضیحات و پلیر حفظ شده‌اند. کارت ضبط‌کننده تنها نام و تصویر دارد؛ دکمه پروفایل/دوره و توضیح اضافه ندارد.
- تصویر و نام از `podcasts.author_id` هستند، نه ناشر یا تأییدکننده. عکس پروفایل فعلی ضبط‌کننده از مسیر عمومی مخصوص همان پادکست منتشرشده دریافت می‌شود؛ کلید فایل و شناسه کاربر بازگردانده نمی‌شوند و هیچ endpoint عمومی دلخواه برای عکس کاربران ایجاد نشده است. بدون عکس سفارشی از آواتار انتخابی ۱ تا ۸ یا آیکون عمومی استفاده می‌شود. **عکس فعلی صاحب پادکست منتشرشده برای بازدیدکننده عمومی قابل مشاهده است**؛ با حذف انتشار endpoint به ۴۰۴ برمی‌گردد. داده خصوصی، نسخه در انتظار و اطلاعات تماس باز نمی‌شوند.
- اشتراک‌گذاری با لینک‌های X، LinkedIn و Telegram فقط با کلیک و با نشانی عمومی همان پادکست انجام می‌شود؛ شبکه خارجی هنگام بارگذاری صفحه فراخوانی نمی‌شود. قابلیت مدیریت، مجوزهای ادمین و policy بررسی و حذف تغییر نکرده و grant جدیدی ایجاد نشده است. تست‌ها مسیر عدم انتشار و انتخاب نویسنده و fallback را پوشش می‌دهند؛ بررسی بصری مرورگر و MariaDB واقعی انجام نشده است.

### تنظیم چیدمان جزئیات عمومی متاکست
- عرض صفحه با نوار ناوبری هم‌تراز و در دسکتاپ ستون اصلی سمت راست و ستون ثابت سمت چپ با نسبت ۷۰ به ۳۰ پس از فاصله ستون‌ها تنظیم شد؛ در عرض کم چیدمان تک‌ستونی است. هاله کارت‌ها از رنگ تم استفاده می‌کند. برچسب کارت نویسنده و ردیف بالای صفحه حذف و عبارت تاریخ به «منتشر شده در» تغییر کرد.
- این تغییر صرفاً نمایشی است؛ انتشار عمومی و مجوزهای مستقل مدیریت پادکست و سیاست مالکیت و تأیید بدون تغییرند. دیتابیس یا migration تغییر نکرده است.

### پیام محدودیت و ظرفیت
- ظرفیت پادکست در stage، submit و edit با شناسه داخلی BUSY از سایر خطاهای نامشخص تفکیک می‌شود و در فرم بدون نمایش کد، پیام صریح تلاش در زمان بعد نشان می‌دهد. محدودیت صریح درخواست نیز پیام مشابه دارد. در پاسخ قطعی BUSY/محدودیت پیش از claim در ثبت و ویرایش، صوت موقت برای تلاش دستی حفظ می‌شود؛ پاسخ قطع‌شده یا ناشناخته همچنان نامشخص است و خودکار تکرار نمی‌شود. هنگام خطای مرحله آپلود صوت، فایل باید دوباره انتخاب شود. سقف‌ها و مجوزهای سرور عوض نشده‌اند.
- برای محدودیت صریح عکس و تأیید و شروع ورود گوگل، پیام مناسب یا بازگشت به صفحه ورود با پیام تلاش بعدی فراهم شد. شناسه وضعیت فهرست پادکست به کاربر نشان داده نمی‌شود. گوگل محدودشده به مسیر ثابت صفحه ورود هدایت می‌شود.
- پوشش همه محدودیت‌ها کامل نیست: برخی محدودکننده‌های ورود، ثبت‌نام، بازیابی، تغییر رمز و کد تأیید طبق قرارداد فعلی از خطای عادی یا پاسخ پذیرش ساختگی قابل تشخیص نیستند؛ تغییر آن‌ها به بررسی محرمانگی حساب، قراردادهای API و تست‌های مجزا نیاز دارد. خطای ناشی از کمبود واقعی منابع یا پاسخ از دست‌رفته نیز لزوماً به معنی پرشدن ظرفیت از پیش تعیین‌شده نیست. مجوزهای session/CSRF، مالکیت و مجوزهای مستقل پادکست تغییر نکردند. تست MariaDB واقعی و مرورگر واقعی انجام نشده است.

### اصلاح چیدمان و افکت جزئیات پادکست
- ستون اصلی و کناری در دسکتاپ به نسبت ۷۵ و ۲۵ از عرض قابل استفاده تقسیم شدند و پس‌زمینه هر سه جعبه از یک مقدار مشترک استفاده می‌کند. افکت کارت‌های کناری فقط در hover یا تمرکز محتوای اشتراک، با هاله داخلی از گوشه‌ها و مرز و با رنگ تم فعال می‌شود؛ حالت کاهش حرکت پشتیبانی می‌شود. عنوان بخش محتوا بزرگ‌تر و فاصله زیر آن مشخص شد.
- دکمه «پروفایل ضبط‌کننده» فعلاً غیرفعال است؛ پروفایل عمومی یا مسیر و داده کاربری جدیدی ایجاد نشده است. برای فعال‌سازی آینده باید نمایش اطلاعات و دسترسی پروفایل جداگانه طراحی شود. مجوزهای مدیریت و انتشار پادکست و دیتابیس تغییری نکردند؛ تست مرورگر بصری و MariaDB واقعی انجام نشده است.

### یکسان‌سازی پس‌زمینه جزئیات پادکست
- برچسب ضبط‌کننده در متادیتای اصلی حذف و نام حفظ شد. علت تفاوت ظاهری پس‌زمینه، ترتیب لایه‌ها بود: canvas پس‌زمینه می‌توانست روی پنل اصلی قرار بگیرد، در حالی که کارت‌های کناری لایه مستقل داشتند. اکنون کل صفحه پادکست بالاتر از canvas است و پس‌زمینه اصلی و کناری همچنان از مقدار مشترک تم استفاده می‌کنند؛ افکت پس‌زمینه خارج از پنل‌ها حفظ شده است.
- این تغییر نمایشی است و مجوزها، داده و مسیرها را تغییر نمی‌دهد. بازبینی بصری مرورگر واقعی و تست MariaDB انجام نشده است.

### پلیر پایدار پادکست عمومی
- یک عنصر صوتی ثابت در layout ریشه فقط برای پادکست عمومی منتشرشده وجود دارد؛ پخش با اقدام کاربر آغاز می‌شود. پلیر پایین صفحه در ناوبری داخلی باقی می‌ماند، توقف نگهش می‌دارد و بستن صوت را متوقف و منبع آن را پاک می‌کند. شروع پادکست عمومی دیگر، منبع قبلی را جایگزین می‌کند. پخش‌کننده پنل همچنان مستقل است؛ از طریق رویدادهای رسانه هر کدام با شروع، دیگری را مکث می‌کند، بدون انتقال صوت خصوصی به پلیر عمومی. صفحه و پلیر شناور به یک صوت واحد متصل‌اند.
- موج میله‌ای صفحه عمومی صرفاً تزئینی است و هنگام پخش با انیمیشن CSS حرکت و تغییر رنگ دارد؛ بازتاب سیگنال یا پیشرفت نیست؛ نوار مجزای پخش برای جابه‌جایی با ماوس، لمس و کیبورد استفاده می‌شود. دریافت دوم فایل، decode، استخراج نمونه و محدودیت‌های قبلی موج واقعی حذف شده‌اند. در پلیر ثابت، دکمه‌های مشترک ۱۵ ثانیه عقب/جلو اضافه و عرض کنترل صدا محدود شده است.
- تداوم صرفاً در مسیریابی داخلی با حفظ layout است؛ refresh، خروج از سایت، مسیریابی تمام‌صفحه، افت شبکه یا محدودیت مرورگر/سیستم عامل می‌تواند قطع کند. داده در localStorage ذخیره یا پخش خودکار پس از refresh انجام نمی‌شود. مدیریت و سطح دسترسی API عمومی تغییر نکرده و فایل منتشرنشده در دسترس عمومی قرار نگرفته است. تست مرورگر واقعی، موبایل، پخش واقعی و MariaDB انجام نشده‌اند؛ تست jsdom جایگزین آنها نیست.


### پیمایش و کنترل‌های پلیر عمومی
- دکمه‌های قبلی/بعدی پلیر ثابت در همان صفحه و همان عنصر صوتی، پادکست عمومی مجاور را پخش می‌کنند. ترتیب مطابق شماره اپیزود نمایشی است: زمان ایجاد و در زمان برابر UUID صعودی؛ قبلی شماره کمتر و بعدی شماره بیشتر دارد. ترتیب تازه‌ترین‌های صفحه اصلی همچنان بر اساس زمان انتشار است و ممکن است متفاوت باشد. دو سر فهرست غیرفعال‌اند و تکرار خودکار وجود ندارد. پایان صوت به‌خودی‌خود پادکست بعدی را شروع نمی‌کند. نام، تصویر و آدرس صوت همگی بر اساس پادکست انتخاب‌شده به‌روز می‌شوند. درخواست همسایه در هنگام تغییر آهنگ لغو و بازخوانی می‌شود؛ در خطا دکمه تلاش دوباره وجود دارد. در صورت لغو انتشار پس از دریافت فهرست، رسانه همچنان در درخواست مستقل بررسی می‌شود.
- مسیر عمومی `GET /api/v1/podcasts/neighbors/:id` تنها شناسه و عنوان نسخه منتشرشده مجاور را بازمی‌گرداند و برای هدف غیرمنتشرشده ۴۰۴ می‌دهد؛ هیچ داده خصوصی یا نسخه کاری منتشر نمی‌شود. دکمه‌های کنترلی و قطر دستگیره‌ها اصلاح شدند. انیمیشن میله‌ها تزئینی، بدون دریافت دوباره صوت یا تحلیل آن است و تنظیم کاهش حرکت رعایت می‌شود. دسترسی‌های مدیریتی و schema تغییری نکرده‌اند. تست API با DB شبیه‌سازی‌شده است؛ MariaDB واقعی، هم‌زمانی و ظاهر مرورگر واقعی بررسی نشده‌اند.

### دانلود و آماده‌سازی پلیر جزئیات عمومی
- در صفحه جزئیات، کنترل‌های قبلی زیر موج با لینک دانلود عریض و افکت مشترک دکمه جایگزین شدند. دانلود با `GET /api/v1/podcasts/:id/download` از همان رسانه نسخه منتشرشده، با `Content-Disposition: attachment` و پسوند صحیح MP3/M4A انجام می‌شود؛ محتوای خصوصی و نسخه کاری دسترسی تازه‌ای ندارند. دانلود یک انتقال مستقل فایل است و ممکن است به‌اندازه فایل ترافیک مصرف کند.
- پس از دریافت موفق جزئیات عمومی، پادکست همان صفحه در پلیر ثابت به حالت مکث آماده می‌شود و فایل به‌صورت خودکار پخش نمی‌شود. طبق این تصمیم، باز کردن جزئیات یک پادکست هنگام پخش سراسری، پخش قبلی را متوقف/مکث و آیتم صفحه را جایگزین می‌کند؛ حرکت به صفحات دیگر همچنان پلیر را نگه می‌دارد. انتخاب قبلی/بعدی در خود پلیر صفحه را تغییر نمی‌دهد. آماده‌سازی برای metadata و دریافت همسایه‌ها ممکن است درخواست شبکه ایجاد کند.
- ترتیب کنترل‌های ثابت از چپ به راست: پادکست قبلی، ۱۵ ثانیه عقب، پخش/مکث، ۱۵ ثانیه جلو، پادکست بعدی است؛ سرعت با همان گزینه‌های پیشین در منوی رو به بالا قرار دارد. مجوزهای مدیریت، دامنه انتشار و schema تغییری نکردند. تست‌های خودکار API از داده mock و فایل موقت استفاده می‌کنند؛ مرورگر واقعی، MariaDB واقعی و هم‌زمانی نشر بررسی نشده‌اند.


### اصلاح جهت پیمایش اپیزودها
- قبلی و بعدی پلیر از ترتیب محاسبه شماره اپیزود (`podcasts.created_at` و سپس شناسه صعودی) میان آثار منتشرشده تبعیت می‌کنند؛ قبلی اپیزود با رتبه کمتر و بعدی با رتبه بیشتر است. عدد اپیزود همچنان رتبه پویاست و با انتشار یا حذف سایر آثار می‌تواند تغییر کند؛ تاریخ انتشار برای این پیمایش معیار نیست. پاسخ فقط شناسه و عنوان نسخه عمومی را دارد و صفحه فعلی تغییر نمی‌کند.
- کنترل انتشار، مجوزهای مستقل مدیریت و schema تغییر نکردند. کوئری با توابع پنجره‌ای روی مجموعه انتشارها کار می‌کند و ممکن است با بزرگ‌شدن داده هزینه‌بر شود؛ بدون اندازه‌گیری ظرفیت production ادعایی نمی‌شود. تست SQL با SQLite در حافظه (از جمله تاریخ انتشار متفاوت، زمان ایجاد برابر و حذف انتشار) و تست مسیر mock و پلیر اجرا شد؛ MariaDB واقعی و بررسی مرورگر واقعی انجام نشدند.

### متادیتا و پادکست‌های مرتبط عمومی
- متادیتای هر پادکست در سرور از جزئیات انتشار فعلی، بدون کوکی و کش، شامل عنوان، توضیح، نویسنده، تاریخ، تگ‌ها و Open Graph/Twitter ساخته می‌شود. تصویر اشتراک JPEG با ابعاد ۱۲۰۰×۶۳۰ از کاور عمومی همان انتشار ساخته می‌شود. برای canonical و تصویر اشتراک در production باید `PUBLIC_SITE_URL` روی origin واقعی HTTPS سایت تنظیم شود؛ در نبود مقدار معتبر این دو حذف می‌شوند. در قطع API متادیتای عمومی جایگزین استفاده می‌شود.
- حداکثر چهار پادکست مرتبط منتشرشده، به ترتیب انتخاب‌شده در نسخه منتشرشده، در ردیفی واکنش‌گرا نمایش داده می‌شوند؛ اگر موردی نباشد کل بخش و عنوان حذف می‌شود. نسخه‌های در انتظار و مقصدهای لغو انتشارشده نمایش داده نمی‌شوند.
- پیگیری آینده: متادیتای پویا و تصویر اشتراک اختصاصی برای صفحات عمومی دوره‌ها و مقالات هنگام پیاده‌سازی داده و صفحه عمومی آن‌ها اضافه شود؛ همچنین در صفحه دوره، بخش پادکست مرتبط تنها در صورت وجود داده نمایش داده شود. صفحه جزئیات عمومی دوره و ارتباط داده‌ای پادکست برای آن در برش فعلی وجود ندارد.
- مجوزهای مدیریتی تغییر نکرده‌اند. تست‌های خودکار با mock و SQLite انجام شده‌اند؛ رندر واقعی شبکه‌های اجتماعی، مرورگر و MariaDB واقعی بررسی نشده‌اند.

### ترتیب جدیدترین متاکست‌ها
- نام نویسنده از زیر عنوان صفحه جزئیات حذف شد و کارت ضبط‌کننده در ستون کناری حفظ شد. فهرست صفحه اصلی اکنون شش اپیزود منتشرشده با بیشترین شماره را به ترتیب نزولی نشان می‌دهد؛ شماره طبق زمان ایجاد اثر و شناسه در صورت تساوی محاسبه می‌شود. ویرایش و انتشار مجدد اپیزود قدیمی آن را به ابتدای فهرست نمی‌آورد. این معیار لزوماً ترتیب زمان نخستین انتشار نیست، مثلاً اثری که دیرتر تأیید می‌شود اما زودتر ساخته شده است. رتبه‌ها با حذف انتشار می‌توانند تغییر کنند.
- جهت چیدمان صریحاً با زبان تنظیم می‌شود: فارسی از راست به چپ و انگلیسی از چپ به راست، و در اندازه‌های کوچک ردیف‌ها به دو و یک ستون تبدیل می‌شوند. سیاست انتشار و مجوزها تغییر نکرده‌اند. تست SQL در SQLite و تست رابط در jsdom انجام شد؛ مرورگر واقعی و MariaDB واقعی بررسی نشده‌اند.

### کارت‌های عریض پادکست‌های مرتبط
- مرتبط‌ها اکنون به شکل ردیف‌های تمام‌عرض داخل بخش اصلی جزئیات و با همان کامپوننت و استایل کارت‌های صفحه اصلی نمایش داده می‌شوند: کاور، عنوان، نام ضبط‌کننده، مدت، شماره اپیزود و لینک گوش دادن. در فارسی ترتیب راست‌به‌چپ و در انگلیسی چپ‌به‌راست است؛ بخش خالی همچنان نمایش داده نمی‌شود و لینک گوش دادن صفحه جزئیات را باز می‌کند، نه پخش خودکار.
- شماره اپیزود از رتبه انتشارهای فعلی محاسبه می‌شود. برای نمایش مدت، مرورگر ممکن است برای حداکثر چهار فایل صوت عمومی درخواست metadata جداگانه بفرستد؛ بسته به مرورگر و فرمت ممکن است ترافیک بیشتری ایجاد شود. مجوزها تغییر نکرده‌اند. تست مرورگر واقعی، MariaDB واقعی و اندازه‌گیری ظرفیت انجام نشده است.

### باز کردن دستی پلیر سراسری
- نوار «افزودن به پخش‌کننده» با استایل و ابعاد مشترک دانلود بالای آن قرار گرفت. ورود به جزئیات دیگر پلیر سراسری را باز یا محتوایش را تغییر نمی‌دهد؛ با کلیک، اپیزود صفحه بدون پخش خودکار آماده می‌شود. بستن پلیر آن را مخفی و منبع صوت را پاک می‌کند و کلیک دوباره آن را باز می‌کند. کلیک روی نوار وقتی همان اپیزود از قبل انتخاب شده، پخش جاری را متوقف نمی‌کند.
- پلیر فعال قبلی در ناوبری داخلی طبق رفتار پایدار قبلی باقی می‌ماند و تا انتخاب دستی اپیزود جدید جایگزین نمی‌شود؛ انتخاب جدید آن را مکث و جایگزین می‌کند. پس از انتخاب، مرورگر ممکن است برای metadata صوت و API همسایه‌ها درخواست بفرستد؛ کارت‌های مرتبط نیز ممکن است مستقل برای مدت درخواست metadata بدهند. مجوز و API تغییری نکردند. تست خودکار jsdom و build انجام شد؛ مرورگر واقعی و MariaDB بررسی نشده‌اند.

### ترتیب موضوعات در جزئیات پادکست
بخش موضوعات (تگ‌ها) پس از بخش پادکست‌های مرتبط نمایش داده می‌شود. هر بخش همچنان فقط در صورت وجود داده نمایش داده می‌شود. این تغییر صرفاً نمایشی است و مجوز و API را تغییر نمی‌دهد؛ تست خودکار ترتیب و حالت خالی اجرا شد، بازبینی مرورگر واقعی انجام نشد.

### پخش مستقیم و تراز کارت مرتبط
- نوار بالای دانلود اکنون «پخش» نام دارد و با اقدام کاربر اپیزود را در پلیر سراسری انتخاب و پخش می‌کند؛ اگر همان اپیزود در حال پخش است، کلیک مجدد آن را مکث نمی‌کند و اگر مکث باشد ادامه می‌دهد. باز کردن صفحه بدون کلیک همچنان پلیر را تغییر نمی‌دهد. جایگزینی پادکست دیگر و خطای احتمالی پخش از مکانیزم پلیر سراسری استفاده می‌کنند.
- در کارت مرتبط، شماره و دکمه در ستون کنار کاور و هم‌ردیف انتهای آن قرار گرفته‌اند، نه در ردیف تمام‌عرض زیر تصویر؛ عنوان‌های بلند می‌توانند ارتفاع را بیشتر کنند تا هم‌پوشانی نداشته باشند. کاور اصلی در نمای تک‌ستونی موبایل وسط‌چین است. مجوزها و API تغییر نکرده‌اند. تست خودکار، lint، typecheck و build موفق بودند؛ مرورگر واقعی بررسی نشده است.
- دانلود از لینک same-origin به endpoint نسخه منتشرشده می‌رود و فایل را با Node.js stream و پاسخ attachment انتقال می‌دهد؛ دریافت Range نیز پشتیبانی می‌شود. سقف ورودی فایل صوت فعلی ۱۰۰ MiB است و موفقیت دانلود تابع ارتباط، فضای دستگاه، مرورگر و زیرساخت است؛ آزمون ظرفیت یا دانلود واقعی فایل حداکثری انجام نشده است.

### مرحله اول دیدگاه‌ها: شمای مشترک و تب مدیریت
- migration آفلاین `0021_overrated_captain_stacy.sql` یک جدول مشترک دیدگاه با متن، نویسنده، وضعیت پیش‌فرض در انتظار، اطلاعات بررسی و والد ایجاد می‌کند؛ کلید مرکب والد، تعلق پاسخ پادکست به همان پادکست را محدود می‌کند. ستون‌های هدف مقاله و دوره پیش‌بینی شده‌اند اما تا ساخت جداول واقعی و افزودن کلید خارجی در migration بعدی با check غیرفعال‌اند. برای حوزه جدید دیگر نیز migration لازم است. چرخه‌های چندسطحی، عمق، تأیید هر کامنت، مشاهده عمومی و هم‌زمانی باید در سرویس آینده کنترل شوند؛ schema به‌تنهایی این سیاست‌ها را پیاده نمی‌کند.
- تب «دیدگاه‌ها» فقط برای Owner و ادمین دارای `podcasts:update`، همان مجوز دیدن آپلود پادکست، در منو و مسیر سروری قابل مشاهده است. در این مرحله فقط صفحه اطلاع‌رسانی وجود دارد و هیچ API ثبت، مشاهده، بررسی، ویرایش یا حذف دیدگاه ساخته نشده است. سیاست مجوز مستقل مدیریت و حوزه‌های CMS/LMS پیش از فعال‌سازی هر عملیات باید طراحی و در سرور اجرا شود؛ مجوز کنونی فقط برای نمایش این تب است.
- سیاست قطعی برای مرحله بعد: حذف کامنت شامل کل زیرشاخه؛ حذف حساب شامل کامنت‌هایش و همه پاسخ‌های زیر آن‌ها، حتی متعلق به دیگران؛ نویسنده امکان ویرایش و حذف ندارد. هشدار حذف حساب این سیاست و پیاده‌سازی‌نشدن فعلی را اعلام می‌کند. کلیدهای حذف نویسنده، پادکست و والد عمداً `NO ACTION` هستند: تا پیاده‌سازی حذف تراکنشی از برگ به ریشه، چنانچه کامنتی به هر روش در DB ثبت شود، حذف مرتبط ممکن است متوقف شود. **پیش از فعال‌کردن ثبت یا درج واقعی کامنت، حذف حساب و پادکست، حذف زیرشاخه، قفل‌گذاری و آزمون هم‌زمانی باید کامل شوند.**
- migration روی هیچ دیتابیسی اجرا نشده است؛ آزمون MariaDB فقط opt-in روی DB خالی اختصاصی آماده شده و اجرا نشده است. قبل از اجرای آینده باید migration قبلی `0020` نیز بررسی شود؛ DDL در MariaDB اتمیک نیست و ابتدا توقف نویسنده‌ها، نسخه پشتیبان و بررسی ترتیب لازم است. آزمون مرورگر واقعی نیز انجام نشده است.

### ظاهر مشترک دیدگاه‌ها در صفحه پادکست
- کامپوننت نمایشی و استایل مشترک `src/components/ui/comments` برای استفاده مجدد حوزه‌های دیگر ساخته شده است. باکس پادکست بیرون پنل اصلی و در ستون راست هم‌عرض آن قرار می‌گیرد؛ در نمای تک‌ستونی زیر محتوا قرار می‌گیرد. طرح از رنگ‌های تم و آیکون‌های خطی اختصاصی استفاده می‌کند و متن دعوت برای هر حوزه از بیرون قابل تنظیم است.
- این مرحله صرفاً ظاهر است: بخش فقط پس از دریافت موفق پادکست نمایش داده می‌شود، پیام صریح عدم فعال‌بودن دارد و دکمه ثبت غیرفعال است؛ هیچ ادعایی درباره خالی بودن داده واقعی یا امکان ثبت/نمایش دیدگاه وجود ندارد. قبل از فعال‌سازی باید API و مجوزها، تأیید، حذف درختی و حذف حساب طبق پیگیری قبلی تکمیل شوند. مجوزها و دیتابیس تغییری نکرده‌اند؛ MariaDB و مرورگر واقعی بررسی نشده‌اند.

### فرم نمایشی دیدگاه
- دکمه ثبت در کامپوننت مشترک، فرم واکنش‌گرا با پیام عمومی‌شدن پس از تأیید، ورودی متن و لغو را باز می‌کند. لغو فرم و متن نوشته‌شده را می‌بندد و تمرکز را به دکمه برمی‌گرداند. ورودی حداکثر ۵۰۰۰ کاراکتر است.
- دکمه ارسال صراحتاً غیرفعال است و هیچ درخواست، ذخیره یا انتشار واقعی وجود ندارد؛ پیام عدم فعال‌بودن حفظ شده تا کاربر تصور نکند نظرش ثبت شده است. API، مجوزهای مستقل، تأیید و حذف درختی و حذف حساب قبل از فعال‌سازی ارسال باید تکمیل شوند. مرورگر واقعی و MariaDB بررسی نشده‌اند.

### بررسی حساب در فرم دیدگاه و پیگیری انتشار
- کامپوننت مشترک هنگام اقدام به نوشتن، وضعیت نشست را بررسی می‌کند: مهمان پیام ورود یا ثبت‌نام در toast دریافت می‌کند؛ نشست در حال بررسی یا دارای خطا پیام مناسب می‌گیرد؛ فرم فقط برای نشست آماده و واردشده باز می‌شود. با خروج یا نامشخص‌شدن نشست، فرم نمایش داده نمی‌شود. این صرفاً تجربه کاربری است و جای احراز هویت سرور را نمی‌گیرد؛ دکمه ارسال همچنان غیرفعال است.
- تصمیم جدید کاربر برای پیاده‌سازی آتی: دیدگاه خود نویسنده پادکست مستقیماً منتشر شود و سایر حساب‌ها به صف بررسی بروند؛ تشخیص باید با نشست معتبر و author واقعی پادکست در سرور باشد، نه مقدار ارسالی مرورگر. پاسخ‌ها و کارت تو‌در‌تو، نشان «ضبط‌کننده» در مقابل «کاربر عادی»، API ثبت و مشاهده، صف واقعی، کنترل دسترسی، محدودیت و هم‌زمانی و تست مربوط هنوز پیاده‌سازی نشده‌اند. برای مقاله و دوره هسته و نما قابل استفاده مجدد باشند ولی قواعد نقش هر حوزه جداگانه تعیین شوند.
- پیش از فعال کردن ارسال، migration آفلاین 0021 و وابستگی قبلی آن باید با هماهنگی بررسی و اعمال شوند و حذف زیرشاخه دیدگاه در حذف حساب و پادکست به شکل تراکنشی پیاده‌سازی و تست شود؛ اکنون کلیدهای محدودکننده در صورت وجود دیدگاه می‌توانند مانع این حذف‌ها شوند. MariaDB واقعی و مرورگر واقعی بررسی نشده‌اند.

### کارت مشترک نمایش دیدگاه و پاسخ
- کامپوننت `CommentThread` و استایل وابسته برای نمایش درخت پاسخ‌ها، نام، تاریخ، نقش کاربر عادی و نشان قابل تنظیم حوزه ساخته و به‌صورت مستقل تست شد؛ متن با رندر متنی React نمایش می‌یابد و آواتار فقط از گزینه‌های داخلی پذیرفته می‌شود. این کامپوننت هنوز به صفحه یا API متصل نشده و داده‌ای عمومی نشان نمی‌دهد؛ نباید برای القای وجود نظر از داده ساختگی استفاده شود.
- درخواست تکمیل سیستم همچنان باز است: سرویس و API ثبت و خواندن، احراز هویت و اعتبارسنجی، تطبیق سروری ضبط‌کننده، انتشار مستقیم او و صف دیگران، صف بررسی، پاسخ‌ها، حذف ایمن درختی و اتصال حذف کاربر و پادکست، محدودیت نرخ، و تست مجوز و هم‌زمانی باید پیش از فعال‌سازی انجام شوند. مقدار نشانِ نقش در کامپوننت صرفاً داده نمایشی است و نباید برای مجوزدهی استفاده شود. migration 0021 و تست MariaDB واقعی نیز همچنان اجرا نشده‌اند.

### حذف زیرشاخه دیدگاه هنگام حذف حساب و پادکست
- حذف حساب اکنون علاوه بر پادکست‌های متعلق به کاربر، دیدگاه‌های او در پادکست‌های دیگر و تمام پاسخ‌های زیر آن‌ها را از برگ به ریشه در همان تراکنش حذف می‌کند؛ شاخه‌های نامرتبط باقی می‌مانند. حذف پادکست نیز همه درخت دیدگاه‌های آن را پیش از حذف خود اثر پاک می‌کند. اگر ساختار معیوب یا چرخه‌ای باشد عملیات خطا می‌دهد و تراکنش برگشت می‌خورد. هشدار حذف حساب متن جدید دارد. این کد به جدول migration 0021 وابسته است؛ کاربر اعلام کرده آن را اجرا کرده، اما وضعیت دیتابیس مستقلاً بررسی نشده است.
- هماهنگی هم‌زمانی حیاتی: هر سرویس آینده ثبت پاسخ باید حساب نویسنده و سپس ردیف پادکست را داخل تراکنش قفل و نشست و انتشار را مجدداً بررسی کند؛ مسیر حذف حساب حساب را قفل و سپس هدف‌ها را قفل می‌کند. تعارض قفل ممکن است به rollback/deadlock منجر شود و نباید موفقیت کاذب نشان دهد. برای هر پادکست درخت کامل فعلاً در حافظه بارگذاری می‌شود و حذف به بسته‌های هم‌سطح صدتایی تقسیم می‌شود؛ ظرفیت داده بزرگ اندازه‌گیری نشده است. تست SQLite و mock موفق و آزمون MariaDB واقعی/هم‌زمانی فقط برای DB خالی اختصاصی آماده ولی اجرا نشده است.
- ثبت، نمایش و بررسی واقعی دیدگاه و نقش ضبط‌کننده هنوز فعال نشده‌اند. قبل از فعال‌سازی لازم است سرویس و API، کنترل دسترسی و CSRF و محدودیت نرخ، صف ادمین، نمایش داده و آزمون‌های هم‌زمانی و حذف عملیاتی کامل شوند. دکمه ارسال همچنان غیرفعال است.

### هسته تراکنشی ثبت دیدگاه پادکست
- هسته داخلی ثبت آماده شد: فقط متن و شناسه والد مجاز است؛ نشست و وضعیت حساب، انتشار اثر و پدرِ تأییدشده در تراکنش با قفل بررسی می‌شوند. شناسه و وضعیت را سرور تولید می‌کند؛ ضبط‌کننده واقعی بر اساس `podcasts.author_id` وضعیت تأییدشده و سایرین وضعیت در انتظار می‌گیرند. خطای نتیجه نامشخص commit از خطای عادی جداست و نباید کورکورانه بازپخش شود. والد نامنتشر/در انتظار قابل پاسخ نیست. تست mock و سناریوی opt-in MariaDB تهیه شده‌اند؛ MariaDB واقعی و هم‌زمانی اجرا نشده‌اند.
- این هسته عمداً به endpoint یا رابط متصل نشده است. قبل از فعال‌سازی عمومی هنوز کنترل CSRF، محدودیت نرخ مشترک، مسیر و اعتبارسنجی HTTP، خواندن عمومی و صفحه‌بندی، صف و مجوز مستقل بررسی، عملیات مدیریت، رابط واقعی، تطبیق نشان و پاسخ‌ها و تست انتهابه‌انتها لازم است. دکمه ارسال همچنان غیرفعال است؛ migration طبق اعلام کاربر اجرا شده ولی مستقلاً بررسی نشده است.

### حذف اطلاعات بررسی دیدگاه و اصلاح فرم
- طبق تصمیم جدید، `reviewed_by`، `reviewed_at` و `rejection_reason` از schema حذف و migration آفلاین `0022_puzzling_shockwave.sql` برای حذف کلید خارجی، ایندکس و ستون‌ها آماده شد. رد آتی به‌جای ثبت دلیل باید دیدگاه و زیرشاخه‌اش را حذف کند. این migration **حذف دائمی اطلاعات موجود این ستون‌ها** است؛ اجرا نشده و MariaDB آزمایش نشده است. پیش از اجرای دستی پس از بررسی migration، پشتیبان‌گیری و توقف نویسندگان لازم است؛ DDL ممکن است ناقص اعمال شود.
- سقف ورودی‌های جدید فرم و هسته سروری ۱۰۰۰ واحد کاراکتری JavaScript است و شمارنده در رابط نمایش داده می‌شود؛ قید قدیمی دیتابیس برای جلوگیری از رد یا دست‌کاری داده موجود همچنان ۵۰۰۰ کاراکتر است. جهت نوشتن فارسی راست‌به‌چپ و عبارت «دیدگاهت رو اینجا بنویس…» شد.
- پیگیری باز: API ثبت و خواندن، محدودیت نرخ، CSRF، صف و عملیات بررسی، مجوزها و اتصال رابط هنوز ساخته نشده‌اند؛ دکمه ارسال غیرفعال مانده و نتیجه تست schema یا هسته داخلی به معنای کامل‌بودن مکانیزم نیست.

### اتصال دیدگاه‌های پادکست
- مسیر ثبت، دریافت و پاسخ تودرتو متصل شد؛ خواندن هر سطح هفت‌تایی با cursor و کنترل عمومی‌بودن زنجیره والدها است. واکشی پاسخ‌ها با انتخاب کاربر انجام می‌شود. حداکثر عمق ۱۰ سطح و حداکثر متن ۱۰۰۰ واحد JavaScript است. هویت از نشست و نقش ضبط‌کننده از `podcasts.author_id` تعیین می‌شود؛ دیدگاه ضبط‌کننده منتشر و دیگران در صف قرار می‌گیرند. POST نیازمند نشست، CSRF، کنترل origin و محدودیت ۱۲ درخواست در ساعت برای هر حساب با limiter مشترک MariaDB است. نتایج نامشخص خودکار بازپخش نمی‌شوند.
- صفحه مدیریت برای وضعیت‌های در انتظار و منتشرشده و عملیات تأیید، ویرایش، حذف قطعی و حذف کل زیرشاخه ایجاد شد. بررسی تنها برای Owner یا ادمین دارای `comments:podcasts:review` است؛ مجوز مستقل پیش‌فرض خاموش است و در تراکنش دوباره بررسی می‌شود. مدیریت دیدگاه خود ممنوع است. دسترسی ادمین صرفاً با `podcasts:update` یا `podcasts:approve` به صف امکان‌پذیر نیست. حذف دلیل یا بازبین را ذخیره نمی‌کند.
- مسیرها به جداول مقاله و دوره تعمیم‌پذیر طراحی شده‌اند ولی فعلاً فقط پادکست فعال است؛ CHECK موجود مقاله/دوره را ممنوع می‌کند. حذف زیرشاخه همه دیدگاه‌های یک پادکست را در حافظه بررسی می‌کند و برای حجم بسیار بالا هنوز بارسنجی نشده است. سطح کلاینت و HTTP با mock آزمایش شده؛ migration 0022، یکپارچگی واقعی MariaDB، رقابت هم‌زمانی و مرورگر واقعی در این نوبت اجرا نشده‌اند. قبل از انتشار عملیاتی باید migration را با پشتیبان طبق برنامه خود اجرا و سناریوی integration را روی دیتابیس خالی و مجزا اجرا کرد.

- نمای خالی دیدگاه پادکست: مداد ریز با آیکون گفت‌وگوی واضح‌تر جایگزین شد و فاصله پیش از علامت تعجب متن حذف شد. تغییر صرفاً ظاهری است و مجوزها و رفتار ثبت/بررسی تغییری نکرده‌اند.

### نمایش پاسخ‌ها و تأیید ارسال
- پاسخ‌های عمومیِ موجود به‌صورت خودکار زیر والد نمایش داده می‌شوند؛ دکمه باز و بسته‌کردن حذف شد. API فقط وجود پاسخ تأییدشده همان پادکست را اعلام می‌کند تا پاسخ در انتظار یا پنهان افشا نشود. صفحه‌بندی هفت‌تایی حفظ شده؛ پاسخ‌های بیشتر به‌صورت تدریجی خودکار دریافت می‌شوند و برای دیدگاه‌های اصلی دکمه «دیدگاه‌های بیشتر» باقی است. هم‌زمانی درخواست‌های خودکار مرورگر حداکثر چهار مورد است.
- ارسال با دیالوگ تأیید بله/خیر انجام می‌شود؛ خیر، Escape یا کلیک بیرون تا قبل از شروع عملیات انصراف و متن را حفظ می‌کنند. حین ارسال امکان بستن و دوباره‌فرستادن وجود ندارد. مسیر `/admin/comments` ابتدا دیدگاه‌های تأییدشده را به ترتیب جدیدترین نمایش می‌دهد و تب انتظار همچنان مستقل در دسترس است.
- بررسی مجوز: سیاست ثبت/بررسی، نشست و مجوز مستقل `comments:podcasts:review` تغییر نکرده است. نیازی به migration جدید نیست؛ همگام‌سازی نسخه frontend و backend برای فیلد `hasReplies` لازم است. تست MariaDB واقعی و ظاهر مرورگر واقعی انجام نشده است.

- پنل مدیریت دیدگاه از کلاس مشترک `administration-card` مانند پنل پادکست استفاده می‌کند تا رنگ، کادر و padding واکنش‌گرا بدون تکرار CSS یکسان باشند؛ مجوزها و منطق دریافت و بررسی تغییر نکرده‌اند.

### بهبود چیدمان دیدگاه‌ها
- فاصله بالا و پایین پاسخ‌های تودرتو اضافه و دکمه‌های تأیید ارسال در مرکز تراز شدند. تب «همه دیدگاه‌ها» در ابتدای جهت خواندن و تب انتظار پس از آن قرار گرفت.
- سربرگ مدیریت محتوا برای پادکست و دیدگاه با کامپوننت و استایل مشترک ساخته شد. شمارنده دیدگاه از سرور و برای همه دیدگاه‌های تأییدشده پادکست‌های منتشرشده (از جمله پاسخ‌ها) محاسبه می‌شود، نه تعداد صفحه فعلی؛ شامل دیدگاه‌های در انتظار یا پادکست نامنتشر نیست. تغییر مجوزی نداشت و شمارنده فقط در مسیر مدیریت مجاز ارائه می‌شود.
- برای این تغییر migration لازم نیست. frontend و backend باید هر دو به‌روزرسانی شوند؛ آزمون MariaDB واقعی و بررسی بصری مرورگر انجام نشده است.

### یکسان‌سازی مدیریت دیدگاه و پادکست
- نوار تب‌ها، سربرگ بخش و استایل دکمه ویرایش میان دو پنل مشترک شد؛ دیدگاه‌ها از `AccountRow` مشترک با انتخاب کیبوردی و عملیات مستقل ویرایش و حذف استفاده می‌کنند. متن سربرگ پادکست‌ها و مقالات را نام می‌برد، ولی وضعیت فعلی صریحاً اعلام می‌کند که مقالات هنوز فعال نیستند و شمارنده فقط دیدگاه‌های تأییدشده پادکست را می‌شمارد.
- هیچ مجوز یا API تغییر نکرده است؛ همان مجوز مستقل بررسی و محدودیت عدم مدیریت دیدگاه خود همچنان در سرور اعمال می‌شود. ظاهر در مرورگر واقعی بررسی نشده است.

- مدیریت دیدگاه: محتوای هر ردیف به ابتدای جهت خواندن (راست در فارسی) تراز شد و بخش عنوان و توضیح مانند صفحه پادکست در یک بلوک قرار گرفت. متن قبلی درباره فعال بودن پادکست حذف و توضیح متناسب با تب جایگزین شد. مجوزها و داده‌ها تغییری نکردند؛ تست مرورگر واقعی انجام نشده است.

### تأیید حذف دیدگاه و اطلاعات فهرست
- حذف دیدگاه اکنون با دیالوگ مشترک عملیات حساس و تایپ نام نویسنده تأیید می‌شود؛ هشدار حذف همه پاسخ‌های زیرشاخه را ذکر می‌کند. حین عملیات، تأیید و انصراف غیرفعال‌اند و در نتیجه نامشخص دیالوگ بسته و فهرست دوباره دریافت می‌شود.
- عنوان پادکست و وضعیت از زیر ردیف حذف شدند؛ API فهرست مدیریت نیز دیگر عنوان پادکست، شناسه والد یا زمان را در پاسخ دریافت نمی‌کند و برای عنوان به جدول revision وصل نمی‌شود. شناسه پادکست برای اعمال مجوز و مدیریت دیدگاه حفظ شده است. صفحه جزئیات جدیدی ساخته نشده است.
- مجوز مستقل و کنترل سروری حذف بدون تغییر است؛ frontend و backend برای پاسخ سبک‌شده با هم مستقر شوند. MariaDB واقعی و ظاهر در مرورگر واقعی در این نوبت بررسی نشده‌اند.

### تب‌های مشترک مدیریت محتوا
- تب‌های پادکست و دیدگاه از `AdminContentTabs` و استایل موجود `admin-content-tabs` استفاده می‌کنند؛ لینک‌های پادکست مسیر و مجوزهای قبلی، و دکمه‌های دیدگاه وضعیت و ترتیب قبلی را حفظ می‌کنند. افکت سراسری درخشش برای دکمه‌های همین تب مشترک اعمال نمی‌شود؛ حالت انتخاب و فوکوس صفحه‌کلید حفظ شده است.
- مجوزهای سرور و نحوه بررسی آن‌ها تغییر نکرده‌اند. تغییر بصری در مرورگر واقعی بررسی نشده است.

### اصلاح حذف دیدگاه و تأیید ارسال
- محدودیت خودکار حذف/ویرایش دیدگاه خودِ بررسی‌کننده برداشته شد: مجوز بررسی مستقل همچنان لازم است و نویسنده عادی حق حذف ندارد؛ تأیید دیدگاه خود همچنان ممنوع است. خطای دسترسی/نبود دیدگاه در رابط مشخص‌تر گزارش می‌شود.
- حذف یک دیدگاه فقط زیرشاخه همان دیدگاه را دسته‌ای و از برگ به ریشه در تراکنش پاک می‌کند؛ شاخه‌های دیگر واکشی نمی‌شوند. قفل پادکست، بررسی تعداد ردیف حذف‌شده و عدم بازپخش نتیجه نامطمئن حفظ شده‌اند.
- مسیر CSRF مدیریت در حالتی که تنها ماژول دیدگاه فعال است نیز فعال شد. پنجره تأیید ارسال مربع و محتوا و خود پنجره مرکزچین شدند؛ در نمایشگر کوچک به محدوده صفحه محدود می‌شود.
- تست‌های HTTP با پایگاه mock و تست کلید خارجی SQLite انجام شده‌اند؛ MariaDB واقعی، هم‌زمانی واقعی و نمایش مرورگر در این نوبت آزمایش نشده‌اند.

### صفحه‌بندی مدیریت دیدگاه و تصویر نویسنده
- فهرست مدیریت دیدگاه مانند پادکست‌ها از `CursorPagination` و استایل مشترک استفاده می‌کند؛ صفحه‌ها کش می‌شوند، تعویض تب و عملیات مدیریت فهرست را از ابتدا دریافت می‌کند و پاسخ قدیمی کنار گذاشته می‌شود.
- در کارت عمومی دیدگاه، عکس واقعی نویسنده از مسیر همان دیدگاه دریافت می‌شود؛ اگر نباشد یا بارگیری نشود، آواتار پیش‌فرض انتخاب‌شده و سپس آیکون عمومی نمایش داده می‌شود. پاسخ‌های تو‌در‌تو نیز همین رفتار را دارند.
- مسیر عمومی تصویر فقط در صورت انتشار پادکست و عمومی بودن دیدگاه و همه اجدادش عکس را ارائه می‌دهد؛ کلید ذخیره‌سازی به مرورگر داده نمی‌شود. مجوزهای بررسی مدیریت تغییر نکرده‌اند. تست مرورگر و MariaDB واقعی در این نوبت انجام نشده است.

### افکت تب‌های داخلی
- طبق درخواست جدید، استثنای قبلی تب‌های مدیریت از افکت مشترک دکمه‌ها برداشته شد. دکمه‌های تب از استایل سراسری و لینک‌های کامپوننت مشترک تب مدیریت از همان `ui-button-sheen` استفاده می‌کنند؛ سایر تب‌های دکمه‌ای موجود نیز از همان افکت سراسری بهره می‌برند. حالت فوکوس و تنظیم کاهش حرکت حفظ شده‌اند.
- این تغییر صرفاً ظاهری است؛ مسیرها، مجوزها و رفتار تب‌ها تغییری نکرده‌اند. نمایش در مرورگر واقعی بررسی نشده است.

- متن راهنمای تکراری تغییر وضعیت از بالای پنل مجوزها حذف شد؛ عنوان دسته و عملکرد و مجوزهای کنترل‌ها بدون تغییر باقی ماندند.

### چیدمان پاسخ‌های دیدگاه
- هر دیدگاه اصلی یک کادر دارد و پاسخ‌های عمومی در همان کادر، با پس‌زمینه متفاوت و حاشیه افقی کم و یکسان نمایش داده می‌شوند؛ پاسخ‌های قدیمی چندسطحی از نظر ظاهری در همان گروه تخت می‌شوند، بدون تغییر والدهای ذخیره‌شده یا حذف داده‌ها.
- فقط دیدگاه اصلی دکمه پاسخ دارد. سرور نیز ثبت پاسخ جدید را فقط برای دیدگاه اصلی منتشرشده همان پادکست می‌پذیرد؛ اطلاعات قدیمی و کنترل انتشار و حذف زیرشاخه تغییر نکرده‌اند. نمایش مرورگر واقعی و MariaDB در این نوبت بررسی نشده است.

### جزئیات دیدگاه و پنجره ارسال
- ردیف دیدگاه به `/admin/comments/:id` می‌رود. جزئیات شامل نویسنده، متن، وضعیت، نوع و زمان ثبت است و پادکست منتشرشده در همان کارت مشترک پادکست با لینک کل ردیف به صفحه عمومی آن نمایش داده می‌شود. اطلاعات پادکست فقط در صفحه جزئیات دریافت می‌شود، نه فهرست مدیریت. طراحی مقالات به آینده واگذار شده است.
- بررسی، ویرایش و حذف از جزئیات و عملیات ردیف از دیالوگ مدیریت مشترک استفاده می‌کنند؛ در نتیجه نامطمئن عملیات تکرار خودکار نمی‌شود و صفحه تازه‌سازی می‌شود. مجوز مستقل بررسی در گیت و endpoint جزئیات و هنگام تغییرات بررسی می‌شود.
- پنجره تأیید ارسال دیگر ارتفاع مربعی اجباری ندارد و به اندازه محتوا با فاصله داخلی محدود است. MariaDB و ظاهر مرورگر واقعی در این نوبت بررسی نشده‌اند.

### بررسی دیدگاه‌های در انتظار
- ردیف‌های صف بررسی تنها لینک جزئیات دارند. جزئیات ابتدا کارت پادکست، سپس مشخصات و متن دیدگاه را نشان می‌دهند؛ برای پاسخ، نویسنده و متن دیدگاه والد نیز از endpoint خصوصی برگردانده می‌شود.
- در انتهای جزئیات در انتظار، تأیید و رد هر کدام پنجره تأیید مستقل دارند. تأیید پس از بررسی مجوز، وضعیت والدها و انتشار پادکست انجام می‌شود؛ رد پس از تأیید، دیدگاه و تمام زیرشاخه آن را دائمی حذف می‌کند. عملیات نامطمئن خودکار تکرار نمی‌شود.
- سرور زیر قفل تراکنش فقط دیدگاه در انتظار را رد می‌کند تا تصمیم قدیمی به حذف دیدگاه منتشرشده منجر نشود. MariaDB و ظاهر در مرورگر واقعی در این نوبت آزمایش نشده‌اند.

### اصلاح ظاهر جزئیات دیدگاه
- کارت پادکست جزئیات دیدگاه و کارت‌های مرتبط صفحه پادکست از یک حالت ردیفی مشترک در `PodcastCard` استفاده می‌کنند: کاور در کنار عنوان و پاورقی قرار می‌گیرد. عنوان اضافه «پادکست مرتبط» از صفحه جزئیات دیدگاه حذف شد.
- دکمه‌های ویرایش و حذف از خود صفحه جزئیات حذف شدند و بازگشت به دیدگاه‌ها در سربرگ قرار گرفت؛ عملیات ویرایش/حذف ردیف‌های منتشرشده و تأیید/رد دیدگاه‌های در انتظار حفظ شده‌اند. رنگ عنوان متن دیدگاه همان رنگ عناوین فیلدهاست. مجوزها بدون تغییرند؛ مرورگر واقعی آزمایش نشده است.

### متن و جایگاه تصمیم بررسی دیدگاه
- دکمه‌های «تأیید و انتشار» و «رد و حذف» در مرکز صفحه و با دکمه تأیید در سمت چپ قرار گرفتند؛ پنجره‌های تأیید جداگانه حفظ شده‌اند. پیام حذف با بیان شرطی به پاسخ‌های قدیمی احتمالی اشاره می‌کند، چون حذف سمت سرور همچنان تمام زیرشاخه موجود را حذف می‌کند.
- مجوزها، CSRF و رفتار سمت سرور تغییری نکرده‌اند. بررسی بصری در مرورگر واقعی انجام نشده است.

### ترتیب نمایش جزئیات دیدگاه
- در جزئیات، کارت مشترک پادکست پس از چهار فیلد اطلاعات و پیش از متن دیدگاه قرار گرفت. برای پاسخ‌ها، دیدگاه والد پایین متن پاسخ و نام نویسنده والد کنار عنوان آن نمایش داده می‌شود.
- مجوزها و عملیات بررسی تغییر نکرده‌اند؛ چیدمان در مرورگر واقعی آزمایش نشده است.

- متن مربوط به پاسخ‌های قدیمی بنا به درخواست از پنجره رد حذف شد؛ رفتار حذف زیرشاخه و مجوزهای سمت سرور بدون تغییر است.

### حداقل طول گذرواژه
- حداقل رمز جدید در ثبت‌نام، بازیابی، تنظیم اولیه و تغییر رمز در کلاینت و سرور به ۸ نویسه Unicode کاهش یافت. حداکثر ۱۲۸ نویسه و ۵۱۲ بایت و الزام حروف بزرگ و کوچک انگلیسی و عدد حفظ شدند. هش‌های موجود و ورود با رمز فعلی تغییر نکرده‌اند و migration لازم نیست.
- کاهش حداقل طول می‌تواند امنیت رمزهای کوتاه را کاهش دهد. کنترل نشست، محدودیت نرخ، مجوزها و روش ذخیره‌سازی تغییر نکرده‌اند. تست مرزی و مجموعه تست frontend/backend اجرا شد؛ MariaDB واقعی بررسی نشد.

### بازگشت از بررسی و ترتیب پاسخ‌ها
- جزئیات بازشده از صف بررسی، پیوند «بازگشت به لیست انتظار» دارد و به تب در انتظار بازمی‌گردد؛ لینک جزئیات دیدگاه‌های منتشرشده همچنان به فهرست همه دیدگاه‌ها بازمی‌گردد. پس از رد موفق نیز بازگشت به همان مبدأ انجام می‌شود.
- فاصله متن و دکمه‌های پنجره بررسی افزایش یافت. پاسخ‌های مستقیم هر والد با ترتیب قدیمی به جدید و صفحه‌بندی مبتنی بر زمان و شناسه نمایش داده می‌شوند؛ دیدگاه‌های اصلی همچنان جدیدترین اول هستند. پاسخ‌های قدیمی عمیق در گروه خود و با روابط قبلی حفظ می‌شوند.
- مجوزها، بررسی اجداد عمومی و CSRF تغییری نکرده‌اند. تست frontend و backend و build موفق؛ MariaDB و مرورگر واقعی آزمایش نشده‌اند.

### پین دیدگاه پادکست
- برچسب «کاربر عادی» به «کاربر» تغییر کرد. تنها ضبط‌کننده واقعی پادکست منتشرشده با نشست معتبر دکمه پین/برداشتن پین کنار پاسخ دیدگاه اصلی منتشرشده را می‌بیند؛ هر پادکست حداکثر یک پین دارد و پین جدید جایگزین قبلی می‌شود. همه بازدیدکنندگان برچسب و آیکون پین را می‌بینند و دیدگاه با پاسخ‌هایش بالای فهرست قرار می‌گیرد.
- اعتبارسنجی سمت سرور، CSRF، محدودیت نرخ، قفل تراکنشی و کلید خارجی حذف پین با حذف دیدگاه/پادکست را پوشش می‌دهند؛ Owner یا ادمین صرفاً به‌دلیل نقش خود مجوز پین ندارند. نتایج نامطمئن بدون تکرار خودکار وضعیت را تازه‌سازی می‌کنند. ترتیب پین در cursor صفحه‌بندی منظور شده است.
- migration `0023_minor_gwen_stacy.sql` فقط آماده شده و اجرا نشده است. اجرای `0022` قبلی تأیید نشده و آن migration مخرب است؛ پیش از اجرای migrationها ترتیب، وضعیت و backup بررسی شود. تست frontend و backend، build، lint و بررسی آفلاین Drizzle موفق؛ MariaDB و مرورگر واقعی آزمایش نشده‌اند.

### ظاهر و شمارنده صف دیدگاه‌ها
- تب و عنوان صف دیدگاه «لیست انتظار» است و توضیح قبلی دیدگاه‌ها حفظ شده؛ حالت خالی و نشان تعداد با مؤلفه‌ها و استایل مشترک صفحات پادکست و دیدگاه نمایش داده می‌شوند.
- تعداد صف از endpoint خصوصی مستقل با همان شرط ردیف‌های pending و مجوز بررسی دیدگاه دریافت و هنگام ورود، فوکوس و هر ۳۰ ثانیه به‌روزرسانی می‌شود؛ صفر و خطا نشان عددی ندارند. مجوز بررسی و ممنوعیت خودتأییدی تغییری نکرده‌اند؛ تعداد مطابق فهرست موجود شامل همه ردیف‌های pending است.
- تست frontend/backend، build، lint و typecheck موفق؛ مرورگر و MariaDB واقعی بررسی نشده‌اند. تغییری در schema یا اجرای migration انجام نشد.

### سازگاری خواندن دیدگاه با دیتابیس پیش از migration پین
- دریافت دیدگاه‌های اصلی هنگام نبود جدول `podcast_comment_pins` فقط برای خطای دقیق نبود همان جدول به پرس‌وجوی بدون پین بازمی‌گردد؛ صفحه‌بندی و ترتیب قبلی و حفاظت اجداد غیرعمومی حفظ می‌شوند. پاسخ‌ها دیگر نیازی به JOIN جدول پین ندارند. خطای جداول دیگر یا اختلالات DB پنهان نمی‌شود.
- تا نصب جدول، بررسی قابلیت پین false و تغییر پین 503 کنترل‌شده است؛ پس از نصب جدول قابلیت بدون restart سمت سرور دوباره فعال می‌شود. مجوز ضبط‌کننده، نشست، CSRF و محدودیت نرخ تغییری نکرده‌اند. هیچ migrationای اجرا نشده و وضعیت 0022/0023 باید جداگانه با backup بررسی شود.
- تست‌های frontend/backend، تست HTTP با mock خطای جدول، build، lint و typecheck موفق؛ MariaDB واقعی بررسی نشده است.

### هماهنگی دکمه‌های بررسی پادکست و دیدگاه
- دکمه‌های بررسی پادکست از کلاس‌های اندازه و رنگ مشترک دکمه‌های بررسی دیدگاه استفاده می‌کنند؛ تأیید سبز در سمت چپ و رد در سمت راست است. چیدمان دکمه‌ها مشترک و خط جداکننده اختصاصی پادکست حفظ شده است.
- مجوزها، دیالوگ‌ها، بررسی نسخه و رفتار API تغییری نکرده‌اند؛ تست‌های مرتبط، lint و typecheck موفق بودند. بررسی مرورگر واقعی انجام نشد.

### تجمیع دسترسی دیدگاه و مدیریت پادکست
- به درخواست کاربر مجوز مستقل دیدگاه از کاتالوگ و فرم حذف و منو، مسیرهای خصوصی و عملیات دیدگاه به مجوز `podcasts:update` متصل شدند. توضیح مجوز پادکست اکنون صراحتاً تأیید/ویرایش/حذف دیدگاه و حذف پاسخ‌ها را بیان می‌کند؛ خودتأییدی ممنوع است.
- مجوز مستقل ذخیره‌شده قدیمی بی‌اثر و از شمارنده‌ها حذف است و به مجوز پادکست تبدیل نمی‌شود. کسانی که تنها مجوز قدیمی دارند دسترسی خود را از دست می‌دهند؛ همه ادمین‌های دارای `podcasts:update` دسترسی دیدگاه دریافت می‌کنند، بنابراین پیش از انتشار بازبینی Owner لازم است. Owner و کنترل پین ضبط‌کننده بدون تغییرند. داده و schema تغییر نکردند و migration اجرا یا تولید نشد.
- تست frontend ۱۵۰/۱۵۰ و backend ۳۲۶/۳۲۶، build، lint و typecheck موفق بودند. MariaDB و مرورگر واقعی بررسی نشده‌اند.

### افکت ظهور متاکست‌های صفحه اصلی
- عنوان بخش از قبل افکت مشترک `start` داشت؛ کارت‌های متاکست صفحه اصلی اکنون با همان سیستم مشترک scroll reveal و افکت `end` ثبت می‌شوند، حتی وقتی داده پس از بارگذاری اولیه یا پس از تلاش دوباره برسد. حذف observer هنگام خروج انجام می‌شود و کارت مشترک در سایر صفحات افکت اجباری ندارد.
- حالت کاهش حرکت، مرورگر بدون پشتیبانی و تعامل کارت مطابق سیستم مشترک موجود حفظ شده‌اند. دسترسی‌ها و backend تغییری نکردند؛ تست‌های frontend، build، lint و typecheck موفق بودند؛ مرورگر واقعی بررسی نشد.

### Comment moderation routing and delegated access
- The administration users router applies its owner-only middleware only to `/admin/users`, so it cannot intercept independently authorized admin domains such as comments. Staff user endpoints keep their own granular permission checks.
- Comment queue, count, detail and moderation still revalidate the active session and require Owner or an active admin with `podcasts:update`; unrelated grants and the retired comment grant do not confer access. Integration coverage mounts users and comments together to catch routing-order regressions. No database migration is required for this fix.

### بازگشت به مجوز مستقل بررسی دیدگاه
- مجوز جدید و پیش‌فرض خاموش `comments:podcasts:moderate` جای وابستگی به `podcasts:update` را در کاتالوگ، پنل و همه عملیات خصوصی دیدگاه می‌گیرد. Owner یا ادمین فعال دارای این مجوز به هر دو تب و عملیات مربوط دسترسی دارد؛ مجوزهای پادکست به‌تنهایی کافی نیستند. محافظ مسیر کاربران محدود به همان مسیر باقی مانده تا ۴۰۳ قبلی تکرار نشود.
- کلید قدیمی بازنشسته `comments:podcasts:review` عمداً احیا یا تبدیل نمی‌شود تا دسترسی ذخیره‌شده غیرفعال ناخواسته دوباره فعال نشود؛ Owner باید مجوز جدید را اعطا کند. خودتأییدی ممنوع، حذف زیرشاخه و سیاست پین بدون تغییرند. migration لازم نیست و اجرا نشده است.

### فاصله راهنمای مجوزهای ادمین
- برای متن راهنمای انتخاب مجوز در صفحه جزئیات ادمین فاصله بالایی اختصاصی اضافه شد؛ سایر متن‌ها و رفتار و مجوزها تغییری نکردند.

### دیدگاه‌های محتوای خود و پاسخ هنگام بررسی
- ادمین دارای مدیریت پادکست، بدون دسترسی سراسری، منو و دو تب دیدگاه پادکست‌های متعلق به خود را دریافت می‌کند؛ فهرست، شمارنده، جزئیات و تغییرات در سرور به ضبط‌کننده واقعی محدود می‌شوند. ادمین دارای مجوز مستقل و Owner دسترسی سراسری و امکان مشاهده دیدگاه محتوای خود را حفظ می‌کنند. مجوزهای دیگر مستقل‌اند.
- پاسخ در جزئیات صف با دو مرحله نگارش و تأیید، دیدگاه و پاسخ را اتمیک منتشر می‌کند؛ هویت پاسخ‌دهنده جعل نمی‌شود و خودتأییدی، حفاظت اجداد و محدودیت نرخ حفظ شده‌اند. فعلاً فقط پادکست پیاده‌سازی شده و DB یا migration تغییر نکرده است.
- تست‌های خودکار backend و frontend و build/lint/typecheck موفق شدند؛ تست پایگاه MariaDB واقعی، مرورگر واقعی و هم‌زمانی واقعی انجام نشده است. پاسخ برای زنجیره‌ای که از عمق نمایش عمومی فراتر برود رد می‌شود تا پاسخ نامرئی منتشر نشود.

### برچسب نقش پاسخ‌دهنده و اندازه عنوان‌های خانه
- پاسخ‌های عمومی نقش فعلی حساب فعال را از سمت سرور دریافت می‌کنند: Owner واقعی از `platform_owner` و ادمین از نقش admin؛ ورودی کاربر نقشی تعیین نمی‌کند. نشان ضبط‌کننده فقط برای صاحب واقعی همان پادکست باقی است و اگر فرد هم‌زمان ضبط‌کننده و ادمین/Owner باشد هر دو نشان نمایش داده می‌شوند. Owner نسبت به نقش ادمین اولویت دارد. این نشان‌ها نمایشی‌اند و به کسی مجوز جدید نمی‌دهند؛ نقش‌های غیرفعال و عزل‌شده نشان مدیریتی نمی‌گیرند.
- عنوان متحرک نخست و عنوان‌های اصلی بخش‌های خانه با محدوده‌های واکنش‌گرا کمی کوچک‌تر شدند؛ عنوان صفحات دیگر و افکت‌ها تغییری نکردند. schema و migration تغییری نکردند.
- تست‌های خودکار backend و frontend و build/lint/typecheck موفق شدند؛ MariaDB واقعی و ظاهر در مرورگر واقعی بررسی نشده‌اند.

### نشان مدیریتی در همه دیدگاه‌ها
- محدودیت نمایش نشان نقش به پاسخ برداشته شد؛ همه دیدگاه‌های منتشرشده اصلی و پاسخ، نقش فعلی حساب فعال را با نشان «مدیر» برای Owner واقعی و «ادمین» برای نقش admin نشان می‌دهند. نشان ضبط‌کننده همان پادکست مستقل است. مجوز، انتشار و schema تغییری نکردند.
- تست‌های خودکار backend و frontend و build/lint/typecheck موفق بودند؛ MariaDB و مرورگر واقعی بررسی نشده‌اند.

### فاصله پنجره پاسخ دیدگاه
- متن پاسخ از مرحله تأیید حذف شد؛ پیام تأیید و دکمه‌ها با فاصله مشخص نمایش داده می‌شوند و در مرحله نوشتن نیز فاصله راهنما و کادر و دکمه‌ها تنظیم شد. بازگشت متن نوشته‌شده را نگه می‌دارد؛ مجوز و عملیات تغییری نکردند.

### اولویت نشان نقش محتوا در دیدگاه
- نشان نقش مرتبط با محتوای جاری بر نشان مدیریتی اولویت دارد: برای دیدگاه اصلی و پاسخ ضبط‌کننده همان پادکست فقط نشان ضبط‌کننده نمایش داده می‌شود، حتی اگر نویسنده ادمین یا Owner باشد. در نبود نقش محتوا، نشان مدیر/ادمین یا کاربر مانند قبل است. این قاعده نمایشی و قابل استفاده برای عنوان نقش محتوای آینده است؛ مقاله و دوره هنوز فعال نشده‌اند. مجوز و API تغییری نکرده‌اند.

### پنجره ویرایش دیدگاه
- حذف از پنجره ویرایش برداشته شد؛ حذف مستقل فهرست و تأیید آن حفظ است. دکمه‌های ذخیره و لغو با استایل و افکت مشترک وسط‌چین و به‌ترتیب در چپ و راست قرار گرفتند. متن خالی یا بدون تغییر پس از حذف فاصله‌های ابتدا و انتها قابل ذخیره نیست و محافظ درخواست نیز آن را رد می‌کند. مجوزها و API تغییری نکردند.

### مسیر فهرست عمومی پادکست‌ها
- پیوند «همه پادکست‌ها» هم‌ردیف عنوان متاکست خانه و واکنش‌گرا اضافه شد. مسیر `/podcasts` فعلاً با کارت‌های مشترک و صفحه‌بندی عمومی قابل استفاده است؛ طراحی اختصاصی طبق جزئیات بعدی کاربر تکمیل خواهد شد.
- API عمومی `/api/v1/podcasts/all` تنها نسخه‌های منتشرشده را با صفحه‌های حداکثر ۱۲تایی و cursor مرتب بر اساس زمان ساخت و شناسه بازمی‌گرداند؛ شماره اپیزود بر اساس کل پادکست‌های منتشرشده محاسبه می‌شود. cursor حذف‌شده خطای کنترل‌شده می‌دهد و رابط امکان شروع مجدد دارد. خطا، خالی، لغو درخواست و اعتبارسنجی داده مدیریت می‌شوند.
- مجوزهای پنل و محتوا تغییر نکردند؛ داده پیش‌نویس یا فایل خصوصی در فهرست خروجی ندارد. migration لازم نیست و اجرا نشده است. تست SQL از SQLite استفاده می‌کند؛ MariaDB و مرورگر واقعی نیازمند بررسی جداگانه‌اند.

### بنر متاکست و آمار مدت
- بالای `/podcasts` بنری هم‌عرض هدر با طرح هم‌خانواده داشبورد، نشان پادکست و دو آمار عمومی اضافه شد؛ طراحی کارت‌های فهرست عمداً تغییر نکرده و منتظر جزئیات کاربر است.
- API عمومی `/api/v1/podcasts/stats` فقط تعداد نسخه‌های منتشرشده و مجموع زمان همان نسخه‌ها را می‌دهد. مدت‌ها به میلی‌ثانیه جمع می‌شوند و فقط حاصل نهایی به ساعت رو به پایین گرد می‌شود. در صورت نبود مدت حتی یک نسخه منتشرشده، ساعت ناموجود است، نه عددی ناقص. هیچ کلید فایل یا اطلاعات پیش‌نویس ارائه نمی‌شود؛ مجوزها تغییر نکرده‌اند.
- migration `0024_shallow_shinobi_shaw.sql` فقط ستون nullable `audio_duration_ms` را اضافه می‌کند و اجرا نشده است. مدت فایل جدید در سرور هنگام اعتبارسنجی خوانده می‌شود؛ در ویرایش بدون جایگزینی صوت، مدت نسخه قبلی حفظ می‌شود. برای تکمیل نسخه‌های قدیمی بعد از migration، از داخل `backend` ابتدا `npm run podcasts:backfill-durations` (فقط بررسی) و پس از بازبینی `npm run podcasts:backfill-durations -- --apply` اجرا شود. عملیات محدود و قابل تکرار است و فایل ناموجود/نامعتبر را صفر فرض نمی‌کند.
- مهم: دستور عمومی مهاجرت همه migrationهای معوق را اجرا می‌کند؛ `0022` شامل حذف ستون‌های دیدگاه است و وضعیت اجرای آن تأیید نشده. قبل از هر مهاجرت، تاریخچه و نسخه پشتیبان بررسی و توقف نویسنده‌ها و ترتیب اجرا هماهنگ شوند. هیچ migration یا backfill روی دیتابیس واقعی اجرا یا تأیید نشده؛ تست SQL از SQLite است و MariaDB واقعی بررسی نشده است.

### کارت آرشیو متاکست و ویرایش دیدگاه
- نام نویسنده فقط از پنجره ویرایش دیدگاه حذف شد؛ شمارنده و سقف ۱۰۰۰ واحد متن همان فرم دیدگاه اضافه شد و متن خالی، بدون تغییر یا بیش‌ازحد قابل ذخیره نیست. حذف مستقل و بررسی مجوز سرور حفظ شده‌اند.
- آرشیو در دسکتاپ ۸۰٪ سمت چپ ظرف را می‌گیرد؛ در موبایل تمام‌عرض است. کارت عمودی از رسانه و افکت هاور مشترک استفاده می‌کند و عنوان حداکثر دو خط، خلاصه توضیحات، نام، زمان، شماره و پیوند پادکست دارد. API آرشیو فقط حداکثر ۲۴۰ نویسه از توضیح نسخه منتشرشده را برمی‌گرداند و پیش‌نویس و کلیدهای خصوصی را افشا نمی‌کند. زمان مانند صفحه اصلی از metadata صوت عمومی بدون پخش خودکار خوانده می‌شود.
- مجوزها تغییر نکردند؛ migration جدید لازم نیست و اجرا نشده است. تست SQL با SQLite است؛ MariaDB و مرورگر واقعی جداگانه بررسی نشده‌اند.

### اصلاح آمار و ظاهر آرشیو متاکست
- فضای فهرست در دسکتاپ ۷۰٪ و در موبایل تمام‌عرض شد؛ کاورهای کارت با نسبت ثابت و `contain` بدون برش و بدون بزرگ‌نمایی در هاور نمایش داده می‌شوند. برای کاورهای جدید یا جایگزین، پردازش سرور نسبت اصلی تصویر را در محدوده ۵۱۲ پیکسل حفظ می‌کند؛ پردازش آواتار تغییر نکرده است. بخش‌هایی که قبلاً هنگام ذخیره‌سازی حذف شده‌اند قابل بازیابی از فایل ذخیره‌شده نیستند و برای آنها باید تصویر اصلی مجدداً بارگذاری شود.
- دو نشان آمار از افکت درخشش مشترک دکمه‌ها در هاور استفاده می‌کنند بدون اینکه دکمه یا کنترل تعاملی جعلی شوند. کلیک بنر هاله محو گذرا دارد و تنظیم کاهش حرکت رعایت می‌شود.
- آمار موجود، مجموع میلی‌ثانیه فایل‌های نسخه منتشرشده را یک‌بار پس از جمع به ساعت پایین گرد می‌کند. نمایش خط تیره یعنی مدت یکی از نسخه‌ها ثبت نشده و نباید مجموع ناقص نشان داده شود. برای فایل‌های قدیمی، مراحل بررسی و ثبت `podcasts:backfill-durations` که بالاتر مستند شده‌اند روی سرور لازم است؛ هیچ عملیات واقعی دیتابیس، فایل یا migration اجرا نشده است. مجوزها تغییری نکرده‌اند.

### تنظیم مجدد کاور و هاله بنر
- تصویر کارت آرشیو عرض کامل محتوای کارت و ارتفاع متناسب با تصویر دارد؛ دیگر به نسبت ثابت یا `contain` محدود نمی‌شود. نسبت تصویر ذخیره‌شده حفظ می‌شود؛ کاورهایی که قبلاً هنگام آپلود بریده شده‌اند همچنان به بارگذاری دوباره اصل تصویر نیاز دارند.
- هاله کلیک بنر با محوشدگی لبه‌ها و انیمیشن ملایم و واضح‌تر بازبینی شد، با هر کلیک مجدداً اجرا می‌شود و برای تنظیم کاهش حرکت خاموش است. این تغییر مجوز یا migration ندارد.

### بازگشت قاب عکس آرشیو
- طبق اصلاح کاربر، قاب عکس کارت‌ها دوباره نسبت افقی ۱۶ به ۹ طراحی اول را دارد و تصویر با `cover` کل قاب را پر می‌کند؛ برش پذیرفته شده است. هاله مات هنگام کلیک فقط روی بنر صفحه آرشیو، با لایه تزئینی غیرتعاملی و رعایت کاهش حرکت بازبینی شد. مجوز یا migration تغییری نکرد.

### بازگشت کارت مشترک متاکست
- به درخواست کاربر هاله کلیک بنر حذف شد. دو نشان آمار افکت مستقل قبلی خود را حفظ می‌کنند. فهرست آرشیو در دسکتاپ دوباره ۸۰٪ سمت چپ است و در موبایل تمام‌عرض؛ کارت همان کامپوننت و چیدمان افقی صفحه خانه است، با کاور و فاصله‌های اندکی کوچک‌تر متناسب با عرض آرشیو. عنوان آرشیو به دو خط محدود می‌ماند و صفحه‌بندی دست‌نخورده است.
- داده عمومی و مجوزها تغییر نکردند و migration لازم نیست؛ ظاهر مرورگر واقعی جداگانه بررسی نشده است.

### جست‌وجوی عنوان متاکست‌ها
- در ستون راست آرشیو ورودی جست‌وجو با ظاهر هم‌خانواده پنل و فوکوس مشخص اضافه شد؛ روی موبایل بالای فهرست قرار می‌گیرد. تایپ با debounce کوتاه و لغو درخواست قبلی فهرست و صفحه‌بندی را از ابتدا به‌روز می‌کند؛ خالی‌کردن جست‌وجو همه نتایج را برمی‌گرداند و خطا و نتیجه خالی جداگانه‌اند.
- `/api/v1/podcasts/all?q=...` تنها در عنوان نسخه‌های منتشرشده و در کل آرشیو جست‌وجو می‌کند؛ شماره اپیزود همچنان نسبت به همه پادکست‌های منتشرشده است. پارامتر محدود به ۱۰۰ واحد، پارامتریزه و کاراکترهای LIKE به‌صورت literal هستند. دسترسی عمومی موجود و مجوزهای مدیریتی تغییر نکرده و migration لازم نیست.
- تست پوشش چندصفحه‌ای، پیش‌نویس، کاراکترهای ویژه و پاسخ دیررس را دارد. تست SQL با SQLite اجرا شده؛ MariaDB و مرورگر واقعی در این محیط بررسی نشده‌اند.

### تنظیم ظریف صفحه جزئیات پادکست
- ستون عنوان با فاصله کمتر و `minmax(0,1fr)` از عرض موجود بهتر استفاده می‌کند؛ عنوان کمی کوچک‌تر و ضخیم‌تر با شکست طبیعی و بدون چینش متوازن اجباری است و واژه‌های خیلی بلند همچنان سرریز نمی‌کنند. کاور موبایل و چیدمان واکنش‌گرا حفظ شدند.
- ارتفاع کنترل‌های پخش و دانلود و اندازه متن و آیکون آنها کمی کاهش یافت؛ ارتفاع موج و ضخامت خط‌های آن نیز اندکی کمتر شد. عملکرد پخش، دانلود، پلیر ثابت و مجوزها تغییر نکردند و migration لازم نیست؛ مرورگر واقعی جداگانه بررسی نشده است.

### تصویر مکعب در هدر اصلی
- تصویر PNG شفاف ارسالی کاربر جای موکاپ ویرایشگر سمت تصویر هدر نشست؛ خود تصویر حفظ شد. چهار آیکون تزئینی کد، آکولاد، ترمینال و پایگاه‌داده روی حلقه‌ای با چرخش آرام قرار گرفتند و جداگانه خلاف جهت می‌چرخند تا جهت آنها ثابت بماند. تصویر در لایه مستقل به‌آرامی شناور است؛ افکت ظهور مشترک، چیدمان زبان‌ها و نسخه موبایل حفظ می‌شود.
- `prefers-reduced-motion` انیمیشن‌های تصویر و حلقه را خاموش می‌کند. تایپ عنوان و سایر افکت‌ها پابرجا هستند؛ کدهای مختص موکاپ حذف شدند. مجوزها، API و دیتابیس تغییری نکردند و migration لازم نیست. تست ساختاری انجام شده؛ ظاهر و انیمیشن در مرورگر واقعی نیازمند بررسی است.

### فاصله و حرکت مکعب هدر
- اندازه مکعب کمی کوچک‌تر شد تا فضای بیشتری تا حلقه اطراف داشته باشد. حرکت شناور به چرخه آرام‌تر ۱۴ ثانیه‌ای تغییر کرد؛ حرکت آیکون‌ها، واکنش‌گرایی و احترام به تنظیم کاهش حرکت حفظ شده‌اند. مجوزها و دیتابیس تغییر نکردند.

### تنظیم دوباره حرکت مکعب هدر
- مکعب کوچک‌تر شد و دامنه شناوری از ۷ به ۱۴ پیکسل افزایش یافت؛ چرخه ۱۰ ثانیه‌ای حرکت را قابل‌مشاهده و همچنان نرم نگه می‌دارد. چرخش آیکون‌ها و تنظیم کاهش حرکت حفظ شدند؛ مجوزها و دیتابیس تغییری نکردند.

### پرتوهای مربعی مکعب هدر
- چرخه شناوری از ۱۰ به ۸ ثانیه رسید. دو موج مربعی و هشت ذره نورانی در لایه تزئینی پشت مکعب به بیرون حرکت کرده و محو می‌شوند؛ این لایه تعامل را مسدود نمی‌کند و با کاهش حرکت خاموش است. چرخش آیکون‌ها و چیدمان واکنش‌گرا حفظ شدند. مجوزها، API و دیتابیس تغییر نکردند.

### نشان معرفی بالای عنوان هدر
- نشان دوزبانه معرفی آموزش برنامه‌نویسی و بلاکچین بالای عنوان افزوده شد؛ رنگ آن از تم سایت پیروی می‌کند و خط نورانی دور کادر برای کاهش حرکت ثابت است. چیدمان RTL/LTR و عرض موبایل لحاظ شد. مجوزها، API و دیتابیس تغییر نکردند.

### تنظیم موج‌های مکعب هدر
- چرخه شناوری به ۶ ثانیه رسید؛ پنج موج مربعی با فاصله زمانی یکسان، پررنگ ظاهر می‌شوند و با گسترش به‌تدریج محو می‌شوند. آیکون‌ها، واکنش‌گرایی و کاهش حرکت حفظ شدند؛ مجوزها، API و دیتابیس تغییر نکردند.

### تنظیم شدت و فرم موج و چشمک آیکون‌ها
- موج‌ها کم‌رنگ‌تر شدند و هر موج از دو مربع با زاویه مخالف تشکیل شد تا ظاهر چندوجهی سیگنال ایجاد کند. حاشیه و پس‌زمینه چهار آیکون در چرخه سه‌ثانیه‌ای ملایم پررنگ و کم‌رنگ می‌شوند؛ چرخش مستقل و کاهش حرکت حفظ شد. مجوزها، API و دیتابیس تغییری نکردند.

### نشان کد و شدت موج مکعب
- نشان تزئینی هدر به `</text>` تغییر کرد و ارتفاع کادر کمی کاهش یافت. موج‌ها بسیار کم‌رنگ‌تر شدند و فقط با هاور روی تصویر مکعب اندکی تقویت می‌شوند؛ چرخه چشمک آیکون‌ها پنج ثانیه شد. کاهش حرکت و چرخش مستقل حفظ شدند؛ مجوزها، API و دیتابیس تغییر نکردند.

### شدت موج و چرخه آیکون‌های مکعب
- موج‌ها در حالت عادی و هاور کمی پررنگ‌تر شدند و چرخه چشمک آیکون‌ها به هشت ثانیه رسید؛ کاهش حرکت و مجوزها بدون تغییر باقی ماندند.

### اصلاح متن نشان هدر
- متن معرفی به‌جای نماد مجزا در قالب تگ `<متن/>` نمایش داده می‌شود؛ جهت فارسی و انگلیسی مستقل و نشانه‌های تزئینی از صفحه‌خوان پنهان‌اند. مجوزها، API و دیتابیس تغییری نکردند.

### اندازه مکعب و حلقه هدر
- تصویر مکعب و دو حلقه کمی کوچک‌تر شدند و مدار چهار آیکون با حلقه بیرونی هماهنگ ماند؛ انیمیشن‌ها و کاهش حرکت حفظ شدند. مجوزها، API و دیتابیس تغییری نکردند.

### جایگزینی مکعب هدر با انیمیشن ارسالی
- GIF ارسالی ۵۱۲ پیکسلی و ۱۰۰ فریم به WebP متحرک ۳۲۰ پیکسلی با پس‌زمینه شفاف تبدیل شد؛ زمان هر فریم از ۴۰ به ۸۰ میلی‌ثانیه رسید و چرخه از ۴ به ۸ ثانیه افزایش یافت. تصویر ثابت قبلی و شناوری عمودی حذف شدند؛ برای تنظیم کاهش حرکت، فریم ثابت همین انیمیشن نمایش داده می‌شود. حلقه‌ها، ذرات و مدار حفظ شدند. پس‌زمینه مشکی GIF اصلی فاقد آلفا بود و به‌صورت تخمینی شفاف شد. مجوزها، API و دیتابیس تغییری نکردند.

### جهت تگ معرفی هدر
- ترتیب ظاهری تگ در فارسی راست‌به‌چپ شد تا `/>` سمت چپ متن قرار گیرد؛ ترتیب انگلیسی و جهت خود علامت‌ها حفظ شد. مجوزها، API و دیتابیس تغییری نکردند.

### سرعت چرخش مکعب هدر
- مدت چرخش انیمیشن از ۸ به ۱۵ ثانیه افزایش یافت؛ فقط زمان فریم‌ها تغییر کرد و تصویر مجدداً فشرده نشد. حالت کاهش حرکت و مجوزها تغییری نکردند.

### تنظیم مجدد سرعت چرخش مکعب
- مدت چرخش از ۱۵ به ۳۰ ثانیه افزایش یافت؛ تنها زمان فریم‌ها تغییر کرد و کیفیت تصویر و حالت کاهش حرکت حفظ شدند. مجوزها تغییری نکردند.

### اصلاح علامت‌های تگ فارسی هدر
- جهت علامت‌های تگ فارسی نیز برعکس شد تا سر علامت‌ها در دو سمت متن درست دیده شود؛ نسخه انگلیسی دست‌نخورده است. مجوزها، API و دیتابیس تغییری نکردند.

### سرعت چرخش مکعب هدر
- مدت هر دور چرخش به ۱۰ ثانیه تغییر کرد؛ تنها زمان فریم‌ها تغییر کرد و کیفیت تصویر و حالت کاهش حرکت حفظ شدند. مجوزها تغییری نکردند.

### تراز عدد ساعت پادکست
- عدد ساعت در کارت آمار کنار آیکون و هم‌تراز با متن قرار گرفت؛ جهت عدد و علامت مثبت جداگانه حفظ می‌شود و چیدمان فارسی و انگلیسی از جهت صفحه پیروی می‌کند. API، داده‌ها و مجوزها تغییری نکردند.

### ادیتور کد در مدار هدر
- تصویر متحرک مکعب و فایل‌های آن و موج‌های چندوجهی و ذرات حذف شدند. شعاع حلقه‌ها و مدار بیشتر شد و موکاپ ادیتور با تایپ کد مسیر یادگیری، ساخت پروژه و کسب درآمد با مهارت جایگزین گردید. آیکون‌های مدار و حالت واکنش‌گرا حفظ شده‌اند؛ برای کاهش حرکت متن کامل ثابت نشان داده می‌شود و تایپ در تب یا ادیتور پنهان متوقف می‌شود. مجوزها، API و دیتابیس تغییر نکردند.

### متن‌های چرخشی ادیتور هدر
- ادیتور پس از نمایش هر قطعه، متن را به‌آرامی پاک می‌کند و سه قطعه متفاوت درباره یادگیری هدفمند، پروژه‌سازی و رشد مهارت در متالرن را نوبتی تایپ می‌کند. فضای لازم برای همه قطعه‌ها رزرو و حالت کاهش حرکت، توقف هنگام پنهان‌شدن و پاک‌سازی تایمرها حفظ شده است؛ مجوزها و API تغییری نکردند.

### حذف حلقه دور ادیتور هدر
- هر دو خط حلقه دور ادیتور و استایل آنها حذف شدند؛ آیکون‌های متحرک و ادیتور حفظ شدند. مجوزها، API و دیتابیس تغییری نکردند.

### حذف آیکون‌های متحرک هدر
- چهار آیکون چرخان اطراف ادیتور و استایل و انیمیشن اختصاصی آنها حذف شدند؛ ادیتور، افکت تایپ و واکنش‌گرایی حفظ شدند. مجوزها، API و دیتابیس تغییری نکردند.

### Article database foundation (offline migration 0025)
- Added four tables: `articles` holds author, optional slug/key, separate working/publication pointers, review metadata and first `published_at`; `article_revisions` holds nullable draft title, description, Tiptap JSON, version, simple free-tag JSON, cover reference/alt and creator; `article_media` owns storage metadata per article; `article_revision_media` records inline media per snapshot. No SEO or reading-time column. Tags are an interim per-revision list, not the postponed controlled vocabulary or an indexed tag search.
- Slug is nullable while drafting. A future service must validate and canonicalize it consistently (including Unicode and URL rules), populate `slug_key` with the canonical UTF-8 bytes, enforce reserved routes, handle unique conflicts, and settle whether published slugs are immutable or need redirects. The DB only checks the pair and uniqueness of the supplied key; it does not normalize or prevent changes. Slug decisions were not explicitly confirmed and remain policy decisions.
- Creation is transactional: insert article without pointers, insert revision, then set working revision/status. Publication sets slug/key, published revision/time and clears or changes working state atomically; subsequent editing creates a separate revision and preserves the original publication timestamp. Both composite pointers, cover and inline media links are constrained to their own article; published and working pointers cannot coincide. Deletion must clear pointers and remove reference rows and revisions in dependency order before media and article. No automatic file deletion is introduced.
- JSON_VALID checks syntax only, not Tiptap schema, link safety, image ownership, tag shape, size or content safety. Future services must validate and limit payloads, verify media references, synchronize `article_revision_media` transactionally, preserve submitted/published snapshots, require authorization and serve media only when referenced by an authorized revision (cover reference included). Data and table existence alone do not grant access; no public routes, media serving, drafts, publishing, editor, permissions or user deletion integration have been implemented. Future account deletion must handle owned articles without deleting unrelated content merely reviewed/published by the user; current RESTRICT references can block deletion when records exist. Article comments remain disabled in `comments` until separately implemented.
- Migration generated offline; no MariaDB database or real data was touched. `npm run db:migrate` applies **all pending migrations**, not just 0025. 0022 is destructive and its real execution status, along with 0023/0024, is not independently verified: inspect history and pending SQL, stop writers, back up and obtain explicit approval for destructive pending migrations before applying anything. MariaDB DDL may partially commit; inspect before retry. MariaDB integration test is opt-in for a dedicated empty database only and has not been run in this environment.

### Article administration visual shell
- Added Owner-only `/admin/articles` and `mine`, `upload`, `queue` tabs using the same content header, tabs, list search styling and empty-state components as podcasts, plus an article icon. Article counts are unknown and data is explicitly unconnected; search is disabled, with no fabricated rows or article actions. Creation and detail pages are deliberately deferred.
- Podcast approve/reject dialogs now use shared, domain-neutral dialog components with caller-provided text; their confirmation, busy, escape and reason rules remain unchanged. These components are ready for article review after its actual workflow and policies are decided; no article review dialog is presented without a real item or action. The related picker shares the same search styling.
- Permissions: the server-verified Owner can see the shell. Staff cannot open any article shell route, even with article-named grants; no new grants, backend endpoints or article data are exposed. This conservative temporary gate must be revisited once the Owner defines article permissions and tabs. Existing podcast access remains unchanged. There is no migration or DB access in this change. Frontend component and route tests cover the shell, Owner/staff gate and unchanged podcast review behavior; browser visual check and real article integration remain outstanding.

### Article migration partial-state diagnosis
- A reported retry failed with `ER_TABLE_EXISTS_ERROR` for `article_media`. This only proves that object already exists; the first failure, history and actual table definitions/data are unknown. MariaDB DDL may commit partially, so no migration SQL was rewritten, no tables/history were dropped or adopted, and automatic retries are unsafe.
- Added `npm run db:diagnose-articles` in backend. It connects only to the configured existing database and prints server version, migration timestamps matched to local tags, article table definitions, row counts and incoming foreign keys; it does not create a database or issue DDL/DML. Review/redact any sensitive information before sharing output. Original migration error is still needed if available. This is a diagnostic, not a repair.
- Migrator now fails closed before trying DDL if any article object exists but the 0025 journal timestamp is absent. It never infers that the tables are safe to delete or that 0025 succeeded. After reviewing diagnostics and a backup, an explicit recovery plan must be selected based on the actual schema and data. `db:migrate` still applies every pending migration; `0022` is destructive and its state must be independently checked. No real database was contacted. Mock-based tests are not a MariaDB integration test.

### Podcast detail small-screen order
- Below the existing 900px breakpoint, the podcast content is followed by the recorder/share section and then comments. The DOM order follows the same sequence, keeping keyboard and assistive-technology navigation consistent; desktop retains its explicit two-column grid and fixed sidebar. The cards' existing responsive layout and sharing behavior are unchanged.
- This is a presentation-only change: no permissions, APIs, storage or migrations changed. Public detail tests, frontend lint and typecheck passed; real-browser visual inspection was not performed. The separate article migration partial-state investigation remains unresolved.

### Podcast share card vertical alignment; article migration first error
- Share card contents are now vertically centered using the existing responsive card dimensions; no permissions, endpoints or data changed. Public detail component tests, lint and typecheck passed; real-browser appearance was not checked.
- User supplied the first 0025 error: MariaDB 10.11.20 rejected `articles_submitted_by_users_id_fk` with error 1901 because `submitted_by` is also used by `articles_working_pair_check` while the FK specifies `ON DELETE SET NULL`. The later table-exists error is a consequence of retrying the incomplete migration. Diagnosis reported four empty article tables, 0025 absent from history, with some foreign keys and indexes not yet created. These results describe the reported moment, not a current verification. Do not retry or remove objects blindly; real MariaDB recovery and compatibility fix remain outstanding, and applied status on any other databases has not been confirmed.

### MariaDB 0025 compatibility correction and recovery prerequisites
- MariaDB 10.11.20 reported error 1901 because `articles_working_pair_check` references `submitted_by` while its FK requested `ON DELETE SET NULL`. Corrected the not-recorded 0025 migration, schema and snapshot to `ON DELETE NO ACTION`; the database CHECK remains intact. This is a meaningful deletion-policy change: a future account-deletion service must explicitly clear a submitter reference when the account is not the author and preserve other people's articles, before deleting the account. Article services and that integration are not implemented. This change does not by itself fix partially created tables.
- The reported database was the only one mentioned and 0025 was absent from its migration history. Because 0025 was edited, the migrator now refuses a database with a differently hashed recorded 0025 (including earlier content), instead of silently claiming compatibility; LF and CRLF variants of the corrected file are accepted. Any other previously applied 0025 requires a separately reviewed forward migration. Earlier migrations remain unchanged.
- The last report showed four empty article tables and only internal article foreign keys, but that report may become stale. Stop all application writers, make and verify a full database backup, update code, and rerun `npm run db:diagnose-articles` before any recovery. Confirm 0025 still unrecorded, all four article tables remain empty, no unexpected incoming FKs or article triggers or other dependencies, and 0022–0024 are recorded; otherwise stop and review. Diagnostic now reports article triggers too. Back up even empty tables because their schema is being removed.
- For exactly that verified partial state, the operator may remove only the four empty incomplete article tables in dependency order (`article_revision_media`, `article_revisions`, `article_media`, `articles`) using `DROP TABLE`, then run the normal migrator once. This deliberately discards those table definitions, never edits migration history manually, and depends on exclusive access. MariaDB DDL is non-transactional; stop on any failure and diagnose again rather than continuing or blindly retrying. If there are records or additional dependencies, do not use this path. The migrator applies all pending migrations, so inspect history before running; previous 0022 is destructive if not already applied.
- SQL/schema checks and an opt-in MariaDB integration scenario test the intended `NO ACTION` and explicit reference clearing. No database was contacted in this environment, so compatibility, full migration, recovery and the user's actual database are NOT verified. The user must test with a disposable MariaDB first when possible and report the first failure if it occurs.

### Related articles
- Added `article_related` in new migration 0026, mirroring podcast related items: up to four ordered, unique, non-self references per article revision, with foreign keys protecting revision ownership and target existence. Draft and published recommendations are separate snapshots. Deleting a referenced article requires explicit handling of references. A future service must validate visibility/publication when displaying targets and implement edits; no API or UI is added here. The user reported the earlier migration issue was resolved, but no database was accessed or verified in this environment.

### Article permissions groundwork (not a completed article service)
- Catalog exposes article update, approve, edit-others, delete, and article comment moderation grants (none are defaults). Existing legacy `articles:read` remains unchanged and does not open article sections. Article shell navigation and server-rendered section gate mirror podcast tab visibility; mine is reachable by authenticated admins, and contains no article data or actions yet.
- Pure article policy contract models edit, publication, review, deletion and article comment scopes, including self-review and self-approval restrictions. It is NOT connected to any route or transaction. Article APIs and comment workflows do not exist, and article comment targets remain disabled by the database CHECK. Labels explicitly mark these grants as future. They must not be considered enforcement until real services revalidate active sessions, admin roles, grants, ownership, publication state and locking on every operation and have end-to-end tests. Granting article permissions does not unlock podcast comment endpoints. No database migration was created.

### Article creation form preview
- Added a UI-only article creation form under the existing permission-gated upload tab. It holds data in component state only: cover preview is local (JPG/PNG/WebP like profile, max 10 MiB), title max 200, description max 2000, free tags max 30 of 80 characters, and a proposed slug format max 200 ASCII characters with lowercase letters/digits and single internal hyphens. RFC 3986 permits a broader unreserved set; this is a deliberately narrower proposed application policy, not a standard requirement. No backend validation, uniqueness check, storage, submit or article selection is implemented. The related picker is a nonfunctional visual placeholder and says so explicitly. The frontend checks are not a security boundary; future services must revalidate all inputs, decode/process uploads, enforce canonical unique slug via database constraint and transactional writes, define reserved routes and handle races. Do not assume slug immutability or normalization decisions have been approved.

### Experimental Tiptap editor (not persistence)
- Added a client-only, lazy-loaded Tiptap 3 editor to the article form, with RTL editing, basic formatting, headings, lists/tasks, alignment, tables and lowlight code blocks with a limited explicit language set. Tests exercise live editor commands in jsdom; browser/IME and assistive technology have not been tested. The form prominently says content is not saved. Inline images, resizing, editor persistence, server-side JSON schema/security validation, draft/version concurrency, article permissions, media authorization/storage and cleanup, related-article search, slug uniqueness checks and publish/review workflows remain unimplemented. No article endpoint or database connection was added. Do not use this prototype for real work; navigation loses text. The next implementation must treat document JSON and all media references as untrusted and validate server-side, recheck permissions transactionally, preserve draft vs published isolation, and test against disposable MariaDB and real browser before enabling real submissions. The current output is not a trusted HTML rendering pipeline.

### Article creation lookup progress
- The upload form now queries authenticated, read-only article lookups for slug availability and published related articles. Only owner or active admin with `articles:update` may use these endpoints, with session/grant rechecked in the DB transaction. Lookup searches only published revisions, escapes LIKE metacharacters, bounds inputs, and paginates; the picker permits up to four and keeps selection only in browser state. Slug availability is advisory and any future write must enforce `slug_key` uniqueness atomically and handle races. No write API, draft save/load, uploaded cover, content/media persistence, review or publication was added. All form data is still lost when leaving; do not use it for real article creation. Opt-in disposable MariaDB coverage was added but skipped in this environment. No user database was accessed.

### Published article lists and read access
- Added read-only published article list endpoints and UI for `all` and `mine`, keyset pagination and escaped search. Only the published revision is read; no draft contents or storage keys are returned. Owner and active admins can read their own published list, while the all list requires owner or an active admin with `articles:update` or `articles:edit-others`, rechecked against the active session and grants inside the backend transaction. This mirrors current podcast list access. Real MariaDB/role/revocation tests are opt-in and were not run here.
- Article creation, mutation, review, deletion, comment moderation and detail APIs do not exist yet; their permission contracts are not complete enforcement. Rows are deliberately not clickable and show that detail is unavailable until the user specifies its design. The list does not show covers because article media serving is not implemented. The UI continues to flag the editor/form as unsaved. No user DB was touched and no migration was added.

### Read-only article review queue
- Added permission-gated article queue reads. The backend revalidates active session, owner or admin role and `articles:approve` under the access lock, selects pending working revisions only, and excludes articles authored or submitted by the reviewer, including owner. No working document or media contents are exposed in the listing. Pagination uses revision creation time and ID. The UI shows the read-only queue and makes clear that review details/approval/rejection are unavailable. This does not implement article creation, review mutations, publishing, deletion, media or comments; these remain unfinished. Integration scenarios were added for an explicitly disposable MariaDB, but must not be run on the user's database and were skipped here.

### Article image storage foundation (not yet wired)
- Added private article-image processing/storage primitives, with byte-signature and decode verification for JPEG/PNG/still WebP, a 10 MiB input limit, 20M-pixel/8000-pixel bounds, rejection of animated inputs, orientation handling, metadata removal, and WebP re-encoding with 1920-pixel maximum side. Files use server-generated UUIDs, private permissions, exclusive creation, bounded reads and symlink avoidance. Tests exercise real Sharp encoding, orientation, invalid/oversize/animated data and private-file operations on temporary files.
- These primitives are not connected to any endpoint, DB, form, draft or editor. They do not establish authorization, upload rate/concurrency limits, transaction coordination, ownership or public visibility. `discard` is a low-level primitive, not a garbage collector: never delete on uncertain commit or a client-supplied key. Future services must resolve keys server-side through records, synchronize revision-media references with transactions, protect published versions, handle uncertain writes and run a DB-backed reconciliation design before enabling cleanup. Save/load, upload, inline images and resizing, and full media lifecycle remain unimplemented. No database was accessed.

### Article editor toolbar and local image preview
- Replaced text buttons with grouped, labelled icon controls; preserved accessible localized names and existing editing actions. Split editor toolbar, icons and extensions into separate modules. Added Tiptap's Image extension, loaded only with the already-lazy editor, to insert a local blob image at the current selection and resize it. The browser preview accepts JPEG/PNG/WebP, 10 MiB per file and at most 20 images/40 MiB per mounted editor, and revokes object URLs on unmount. This is a browser memory bound, not a backend security check. Remote pasted images and image markdown input rules are not accepted by the image extension in this prototype.
- No content or images are uploaded or saved by this work: the user is warned in the UI. The separate server image storage primitive remains disconnected. Future real integration must use authenticated scoped media IDs, bound intake and decode on the server, verify all image references inside revision transactions, keep draft/public media visibility separate, and handle safe cleanup, revision races and ambiguous commits. The user still cannot use the form for real articles. Browser resize/drag and full mobile interaction have not been verified outside jsdom.

### Article editor follow-up
- The toolbar now selects normal paragraphs or headings 1–6. Explicit bullet and decimal marker styles override the application reset in the editable area; nested unordered lists use circles. The body image extension no longer enables manual resize; local preview images occupy a consistent, responsive centered width. The cover and inline browser pickers both accept JPEG, PNG and WebP up to 10 MiB per non-empty file. This browser-side check is not image validation or a substitute for the private server processing primitive. These remain local previews, not uploads; publishing, final confirmation, queue actions and DB-backed article creation are still not implemented. Visual list markers and image sizing still need a real-browser test.

### Article editor text colors
- The local-only editor uses Tiptap's TextStyle/Color and multicolor Highlight marks with a fixed palette and explicit reset controls. Heading options are labelled H1–H6. These marks are only in the temporary editor document; any future server-side document validation and public renderer must explicitly support a bounded color palette and the `textStyle` and `highlight` marks, and must not trust arbitrary client-supplied CSS. Colors and their contrast have not been validated in a real browser. Article persistence and publication are still disconnected.

### Own article review queue
- `GET /api/v1/admin/articles/my-queue` lists only pending working revisions where the authenticated active owner/admin is author or submitter. It shares the existing `mine` session/role check, exposes summary fields only and uses keyset pagination. The “My articles” section now switches between published items and this personal queue; the review queue for other people's submissions remains separate. This is read-only: article creation, draft saving, media upload, review detail/approval/rejection and publication are still not implemented. Integration coverage has been added but requires a disposable MariaDB; it has not been run against a real database in this environment.

### Article editor color picker
- Replaced the old select menus and direct Tiptap color/highlight extension dependencies with a split-button palette using Radix Popover and react-colorful. Users can apply the last color, choose a preset, enter a custom hex color or remove color/highlighting. The popover is portalled to avoid the sticky toolbar's clipping and supports keyboard dismissal; color changes only apply on selection or confirmation, not continuously while dragging.
- Small local Tiptap marks preserve the existing `textStyle.color` and `highlight.color` JSON names for compatible documents and limit generated CSS to valid opaque hex colors. Highlights choose a contrasting default foreground; an explicitly colored span remains inside the highlight so the chosen text color wins. Any future server validation and public renderer must validate and support these marks and explicit colors, not trust arbitrary JSON or CSS. This editor is still local-only and does not persist documents or images.

### Article write and review work in progress
- The article form now sends bounded multipart requests to a streaming same-origin proxy. The backend validates a bounded ProseMirror schema and image references, decodes/re-encodes images, reserves slugs through the unique key, and writes revisions, media and related links transactionally. Owner submissions publish; other authorized admins submit for review. A reviewer must not be the author or submitter, and review decisions use the expected revision ID.
- Unpublished author-owned drafts and returned submissions can be saved, listed and reopened. A save is an explicit snapshot, not autosave. The server checks the active session and grants, ownership and expected revision. The previous immutable revisions and media are retained. Referenced images are reuploaded on save, but byte-identical media belonging to the locked previous revision is reused to avoid recompression and unnecessary duplicate storage. Changed images still create retained files; garbage collection is not implemented. A failed/uncertain commit retains its files for reconciliation; do not delete unreferenced-looking files without a DB-aware recovery procedure and retention window.
- This is not a complete article-management workflow: editing an already-published article, editing other authors' articles, deletion, account-deletion integration, article comments, and a public article detail/renderer remain unimplemented. The account deletion service does not yet account for article FKs. The public detail page was explicitly deferred. Do not enable article comments by changing the CHECK alone.
- Unit/mock HTTP tests and builds were run. The new MariaDB write/review scenario is opt-in in `backend/test/integration-mariadb.mjs`; it was skipped here. It migrates an EMPTY disposable `metalearn_test_*` database, never use a real/shared database. Browser-authenticated end-to-end coverage has not been run. No user database or migration was touched.

### Article permission alignment
- New administrators no longer receive the legacy `articles:read` default. That legacy grant remains in the catalog for existing assignments but does not grant access to article management. Existing explicitly assigned grants are not modified by this code change.
- The sidebar, server-rendered page gate, and current article lookup service require an effective article capability. `articles:update` allows creation, own drafts and own lists plus all published articles; `articles:approve` allows only the review queue and never review of a work authored or submitted by the reviewer. `articles:edit-others` and `articles:delete` permit the published listing, but the corresponding edit/delete operations are not implemented. The requested future delete policy allows deleting own or others' published works. Do not interpret the policy helper as an implemented endpoint.
- Article comment permissions remain future-only; `articles:update` is intended to scope own-article comment moderation and `comments:articles:moderate` all articles, subject to self-approval restrictions. No comment route, grant, or CHECK was enabled. Published editing, deletion, safe media cleanup and account deletion remain future work. Database tests require an isolated disposable MariaDB and were not run against the user's database.
