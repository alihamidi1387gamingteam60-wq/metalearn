# Owner-managed admin access (backend foundation)

## Scope and limits

**Delegated administration:** explicitly granted administrators may suspend/reactivate or permanently delete eligible non-owner, non-admin users. Each action independently rechecks role, active session, grant and target in its transaction. Admin appointments, role removal and permission editing remain owner-only; access-audit visibility can be separately granted as described below. See the scope and remaining limits below.

This implements the first backend slice of `docs/architecture/ACCESS_POLICY_DECISIONS_FA.md`, not an end-to-end admin panel. Owner appointments, read-only default grant snapshots, individually editable grants, last-grant removal confirmation, access audit and server-side authentication/authorization are implemented. The catalog is a controlled allow-list; entries for CMS, LMS, finance and other future domains **do not implement their endpoints or authorize a resource without that domain's policies**. No teacher profile, teacher assignment, teacher content delegation, CMS, LMS, resource filtering or review workflow exists here. No promise of complete security or production readiness is made: previously verified phone numbers have not been independently reverified, and provider/browser tests still apply.

The Owner administration workspace is at `/admin`, with `/admin/admins`, `/admin/admins/:userId`, `/admin/candidates` and `/admin/audit`; the old `/dashboard/admin` redirects there. Each rendered management page checks the current session on the server using uncached requests: the Owner-only catalog identifies Owner, while a staff snapshot gates delegated pages by the relevant grant. The browser may refresh an expired session and retry the server page; backend APIs independently enforce authorization on every request. The UI uses those APIs for appointment, permission changes and audit; other domain management remains unimplemented. A caller must not treat a frontend menu, `GET /access/me`, an arbitrary ID or a JWT claim as authorization. Every future endpoint must enforce authorization and resource-specific ownership, scope, workflow, field projection and safe file access, including hiding Owner and other admins from standard admin results. Define owner access explicitly per domain; `requireAdmin` does not automatically treat Owner as admin. For mutations, recheck authorization close to the protected write and consider transactional races, not merely UI or a middleware check. Read-only defaults include only agreed non-sensitive views; contact and financial grants are separate, and future reporting/list endpoints must enforce privacy and exclude sensitive fields independently. Passwords, tokens and verification codes must never be exposed.

Sources: [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [NIST SP 800-162](https://nvlpubs.nist.gov/nistpubs/specialpublications/nist.sp.800-162.pdf).

## Deployment safety

Migration `0010` was generated offline; it has not been run on the user's database. Before *any* real migration, back up and obtain permission; stop concurrent writers and review DDL and rollback/recovery plan. MariaDB DDL may partially commit. The migration runner blocks existing admin assignments when the new admin access table does not yet exist, rather than silently assigning or losing access. Inspect and explicitly design an upgrade for any existing admins before migrating. Partial migrations must be inspected manually; do not blindly rerun. Runtime DB credentials must have minimum rights; a separate migration account is preferable.

## Scoped admin user management

The shared workspace admits an active administrator. With `users:read`, the administrator can list and view basic details and photos of non-owner, non-admin users. Queries recheck the active session, role and grant, exclude privileged targets, and expose no contact or wallet data by default. Name search is available with `users:read`; email/phone matching and contact details additionally require `users:contacts:read`. Wallet history requires both `users:read` and `wallets:read`; it reads through the same connection used to lock and revalidate authorization. The UI and route handlers check grants separately, and the server never relies on the visible buttons. Administrative access snapshots in the page can become stale until navigation or refresh; backend checks still apply to each request.

Delegated `users:suspend` and `users:delete` operate only on eligible non-admin users, enforce exact-name confirmation and CSRF, and use the existing mutation flows. A transaction first serializes against Owner role/grant changes, locks and rechecks the admin's active account, session, role, operation-specific grant and target, then performs the write. Revoked or missing grants are rejected. Existing owner routes remain owner-only. As requested, permanent deletion is not itself audited, and existing audit records involving the target are erased. Existing filesystem, in-flight notification and external storage limitations still apply.

`users:update` does not yet have a corresponding admin operation; future modules and their permission-specific workflows are also not implemented. Contacts/wallet details require `users:read` as well as their separate grants. Optional disposable-MariaDB integration tests exercise scoped visibility, data grants and delegated actions but were not run against a real database; mocks and UI tests do not establish transaction/concurrency correctness in MariaDB.

## API

Routes are mounted only when `createApp` receives `authorization` and `accessManagement`; production `server.ts` wires both. Requests use existing access cookies. Mutating routes require the existing CSRF cookie + `X-CSRF-Token` and an allowed `Origin` (get the token via `/api/v1/access/csrf` for access routes or `/api/v1/admin/csrf` for administration routes). Responses have `Cache-Control: no-store`.

- `GET /api/v1/access/me` — signed-in user's roles and current `adminPermissions`. This is UX information, not authorization. It does not derive workspaces or teacher permissions.
- Owner-only `GET /api/v1/access/catalog` — recognized admin grant names and appointment defaults. Future entries may be changed before their own domain is implemented.
- Owner-only `GET /api/v1/access/candidates?limit=50&after=<user-uuid>` — eligible active non-owner, non-admin candidates, minimal fields ordered by UUID; at most 100. Continue with last returned userId when a page is full. Identity is never accepted from headers.
- Owner-only `GET /api/v1/access/admins?limit=50&after=<user-uuid>` — `{items, nextCursor}` contains only userId, displayName and permissionCount; no permission list, version or appointment date is included. Existing unmanaged legacy admin assignments require migration review and are not silently listed as managed. This projection changes the earlier list response; deploy frontend and backend together.
- Owner-only `GET /api/v1/access/admins/:userId` — current admin details, including version, permissions and appointment DATETIME as the database-recorded wall-clock value. Only an Owner may read this endpoint. The directory fetches this snapshot on entering details or preparing role removal; mutations still enforce version and authorization.
- Owner-only `POST /api/v1/access/admins` — `{userId, reason?}`. Inserts role, a snapshot of current defaults and audit in one transaction. User must be active; owner and existing admins are rejected.
- Owner-only `PUT /api/v1/access/admins/:userId/permissions` — `{version, permissions: [...], confirmRemoval?: boolean, reason?}` replaces all grants atomically. `version` is the opaque UUID from the latest snapshot; stale forms return 409. Reappointment gets a new UUID, so a stale form from an earlier assignment cannot overwrite it. Unknown/duplicate permissions return 400. Empty grants without confirmation return 409 `CONFIRM_REQUIRED`; with explicit `confirmRemoval: true`, removes the admin assignment and returns `data: null`, preserving independent roles. Request/confirmation are validated again on the server.
- Owner-only `GET /api/v1/access/audit?limit=50&cursor=<nextCursor>` — `{items, nextCursor}` ordered by timestamp and id; at most 100 rows. Free-text reason is optional; do not enter secrets. Leading/trailing whitespace is normalized by the request validator without weakening strict validation of other fields. Unicode support also depends on the existing database, table and connection character sets: new databases provisioned by the project default to utf8mb4, but existing databases are not converted automatically. Audit records are in the same transaction as changes. Retention, export and operational access policies need a product decision.

State-changing transactions serialize on the owner record, recheck the owner's active account, session and singleton ownership inside the transaction, lock the target, check the opaque version, write grants/role and audit, and roll back on error. A regular authenticated request still revalidates its own session on every protected call. Deactivated targets may have existing admin access removed or changed; only active targets can be appointed. Do not infer that a successful route test proves concurrent behavior in MariaDB.

## Tests and future integration

Run `npm test` and `npm run db:check` in `backend/`. Optional `npm run test:integration` runs only with explicit disposable MariaDB configuration and rejects unsafe or nonempty databases; see `TESTING.md`. It includes the permission transaction concurrency case. Migration, real MariaDB concurrency and browser tests remain **unverified unless separately run and reported**. No database migration is performed by normal unit tests.

When future modules are implemented: review the recorded product decisions, add only needed permission keys and resource policies, test teacher/admin/owner combinations and other users' objects, privacy-sensitive fields, revocation with old tokens, preview isolation and CSRF; do not silently reuse a generic read grant for sensitive data. Teacher content delegation, approval and exact lifecycle are deferred until teacher profiles and content domains exist. Last-grant role removal, delegated audit scope, and zero silent self-escalation are required invariants.

### Permanent user deletion

The Owner-only `DELETE /api/v1/admin/users/:id` requires CSRF and the exact current display name. It rechecks the active Owner session under a transaction lock, refuses self-deletion, deletes the target's implemented dependent records (including admin grants and wallet ledger), and removes the current stored avatar. Audit rows naming the user as actor or target are also erased. There are currently no database-backed courses or orders to erase; any future tables referencing a user must be added to the deletion workflow and its integration tests before release. Foreign-key constraints should cause unknown linked records to fail deletion rather than silently orphan them.

The database and avatar filesystem cannot commit atomically. The current photo is removed after SQL succeeds but before commit: if commit fails or its outcome is ambiguous, the account may remain without that photo. Check the account and storage before retrying. A notification already claimed by a worker can still be delivered after deletion; removing a queued record does not recall an in-flight external request. Old avatar files whose keys are no longer associated with the account cannot be identified by this operation. Backups, external providers, and shared or keyed rate-limit records are not automatically erased. Operators must account for these separately according to the deployment's retention policy. Verify the deletion integration test against an explicitly disposable MariaDB instance before deployment.

The management activity feed currently covers administrator appointments, permission changes, administrator-role removal, account suspension/reactivation, and administrative session revocation. The list is keyset-paginated and returns only the event ID, action and time, without joining user names or loading change payloads and reasons; a separate authorized endpoint returns the selected event. The list response no longer includes user IDs or names; deploy the frontend and backend together. Display names are joined from current user records, not historical snapshots. Permanently deleting a user deletes audit entries where that user is actor or target; the deletion itself is not recorded. This feed is not a comprehensive record of unsuccessful requests or future modules.

Audit `created_at` is a timezone-less database `DATETIME`, generated by the database session's `CURRENT_TIMESTAMP`. The audit API returns its recorded wall-clock value without a UTC suffix; the UI formats that value without shifting it. On a database session configured for Asia/Tehran this shows Tehran wall time. An existing value cannot reveal its original timezone if the server/session timezone changed; this display is not a general timezone conversion. Do not change the database timezone or rewrite old values without an explicit data and timestamp policy. Audit pagination uses the unchanged stored datetime and ID.

Google sign-in can link a Google-verified Gmail to an existing active account only when that exact local Gmail contact is already verified and no Google identity conflicts. This adds an authentication method to the same principal; it does not grant roles or admin permissions. Existing backend authorization and scope checks continue to apply, including to Owner and admin accounts. Real-provider and disposable-MariaDB concurrency tests remain separate from mocked tests.

The account security page supports initial password creation only for the authenticated principal with a linked Google identity and no existing credential. It uses the existing self-service `contact:manage` permission; it is not an administrator action on other users. Admin role and grant policies are unchanged. Real MariaDB concurrency remains unverified.

## Delegated read-only administrator and access-audit views

Two independent, non-default grants are managed exclusively by Owner: `admins:read` and `access-audit:read`. `GET /api/v1/access/staff/admins` and `/staff/admins/:userId` expose the minimal list and name/appointment date of other managed admins, excluding both the requesting admin and Owner; they never return permission lists or contacts. `GET /api/v1/access/staff/audit` and `/staff/audit/:id` expose the existing access audit, including actor and target names and IDs, changes and optional reason in details. This can reveal Owner identity as an audit actor even without `admins:read`; granting it is a deliberate privacy decision. Neither grant authorizes changes, appointment, role removal or owner-only endpoints.

Each route checks the current admin role and its specific grant, and the read transaction revalidates the active account, session and grant under the same owner lock used by permission changes. Standard user-directory exclusions stay intact. List results and visibility updates are subject to the existing frontend snapshot until navigation/refresh (also refreshed on focus and periodically while visible); backend enforcement applies immediately to requests. The owner may add the grants using the existing grant table; no new schema or migration is introduced. Deploy backend and frontend together, and do not revert the backend to an older catalog while new grants are stored without a compatible rollback plan. Automated route/service/UI tests use mocks; real MariaDB concurrency and full real-account authorization flows have not been tested.

The Owner's permission editor groups the catalog into tabs. The Default tab is derived from the catalog's `defaults` response, not the administrator's currently enabled grants; switching tabs never resets unsaved changes. Other groups are presentation only, with unknown future catalog keys shown under Other. Switches modify a draft and the existing Owner-only, CSRF-protected update remains the sole way to save it. The UI grouping does not grant access or make unfinished domains operational.

## Administrative user sessions

Owner may list and revoke active sessions for a selected user. Staff must have both `users:read` and the non-default `users:sessions:revoke` grant; the latter independently enables both listing and revocation, not just deletion. Staff scope excludes Owner, self, and other admins, including direct requests. Each request locks and revalidates actor, active session, role, grants and target; revocation also locks the selected active session, checks that it belongs to the target, refuses the acting session, checks the exact current target name and revokes its refresh tokens and session atomically. CSRF applies to writes. Each successful revocation records a `session_revoked` access audit event without storing the session ID or user agent.

`GET /api/v1/admin/[staff/]users/:id/sessions` supports `after` UUID cursor, 7 results per page. `DELETE /api/v1/admin/[staff/]users/:id/sessions/:sessionId` accepts `{confirmName}`. Responses do not contain IP addresses, tokens or session secrets; user-agent data is used to describe the device. A stale page is not authorization. Existing grants of `users:sessions:revoke` become effective upon deployment and must be reviewed beforehand. No schema or migration changed. Automated tests use mocks; disposable MariaDB integration scenarios exist but have not been run here.

### لاگ عملیاتی بک‌اند
لاگ خطای فرایند در stderr ثبت می‌شود و endpoint یا رابط مشاهده در پنل ندارد؛ هیچ grant موجودی از جمله `access-audit:read` به لاگ عملیاتی دسترسی نمی‌دهد و مجوز تازه‌ای اضافه نشده است. مشاهده محدود به دسترسی عملیاتی سرور/جمع‌آورنده است. در صورت افزودن پنل، مجوز و دامنه، حفاظت داده و audit باید جداگانه طراحی و تصویب شوند. جزئیات و محدودیت‌ها در `docs/BACKEND_LOGGING_FA.md` است.

### نشانی عمومی کوتاه پادکست
نشانی کوتاه فقط نمایش برگشت‌پذیر UUID است و خود مجوز یا رمز نیست؛ جزئیات عمومی همچنان فقط نسخه منتشرشده را از API عمومی دریافت می‌کند. نشست و مجوزهای مستقل ویرایش، بررسی و حذف و scope مالکیت بدون تغییر برقرارند و برای این نشانی grant یا پنل مدیریتی جدیدی اضافه نشده است.

### محدودسازی درخواست ویرایش پادکست
سهمیه ویرایش از stage و ایجاد جداست، اما هیچ مجوز جدیدی اضافه نمی‌کند و نشست/CSRF، مالک اثر یا مجوز مستقل `podcasts:edit-others`، محدودیت نسخه در انتظار و بازبینی مجوز در تراکنش ثبت همچنان برقرارند. جزئیات نرخ‌ها و تست‌های اجرا/اجرانشده در `docs/DESIGN_NOTES.md` ثبت شده‌اند.

### تصویر ضبط‌کننده پادکست عمومی
عکس پروفایل فعلی نویسنده (`podcasts.author_id`) فقط از مسیر مخصوص پادکست منتشرشده به‌صورت عمومی نمایش داده می‌شود؛ دسترسی عمومی به عکس سایر کاربران، نسخه در انتظار، کلید فایل، شناسه کاربر یا اطلاعات تماس اضافه نشده است. مشاهده صفحه عمومی grant ادمین لازم ندارد؛ مجوزهای مستقل مدیریت و policy بررسی/حذف تغییری نکرده‌اند. آزمون واقعی MariaDB و مجوزهای هم‌زمانی در این برش انجام نشده است.

### دکمه پروفایل ضبط‌کننده
دکمه نمایشی پروفایل ضبط‌کننده در صفحه پادکست غیرفعال است و endpoint یا اطلاعات عمومی تازه‌ای ایجاد نمی‌کند. هنگام ساخت پروفایل عمومی باید سطح افشای اطلاعات، دامنه و کنترل دسترسی جداگانه بررسی شود؛ grant مدیریتی موجود تغییر نکرده است.

### پلیر پایدار پادکست عمومی
پلیر سراسری فقط URL صوت و کاور انتشار عمومی فعلی را استفاده می‌کند و دسترسی به فایل خصوصی یا در انتظار بررسی اضافه نمی‌کند. پخش‌کننده پنل مستقل و تحت مجوزهای پیشین باقی می‌ماند و صوت خصوصی به context عمومی منتقل نمی‌شود. موج تزئینی با CSS متحرک است و هیچ درخواست یا تحلیلی برای تولید آن انجام نمی‌شود؛ endpoint و grant جدیدی وجود ندارد. جریان موجود ممکن است تا پایان اتصال باز پس از لغو انتشار ادامه داشته باشد؛ درخواست‌های بعدی تابع سیاست فعلی endpoint عمومی‌اند. تست MariaDB و مرورگر واقعی در این برش انجام نشده است.


### پادکست عمومی قبلی و بعدی
مسیر `GET /api/v1/podcasts/neighbors/:id` تنها برای پادکست منتشرشده و همسایه‌های منتشرشده‌اش شناسه و عنوان نسخه عمومی را می‌دهد؛ نسخه کاری، اطلاعات تماس و کلید رسانه باز نمی‌شوند. مجوزهای مستقل مدیریت، مالکیت و بررسی تغییری نکردند و نیازی به grant تازه نیست. در صورت لغو انتشار، درخواست همسایه یا رسانه بعدی تابع وضعیت انتشار جاری است. MariaDB واقعی و سناریوی تغییر هم‌زمان انتشار در این برش اجرا نشده‌اند.

### دانلود پادکست منتشرشده
مسیر عمومی دانلود همان بازبینی نسخه منتشرشده و همان فایل صوت عمومی را به‌صورت attachment ارائه می‌کند؛ فایل خصوصی، نسخه در انتظار و کلید ذخیره‌سازی قابل انتخاب نیستند. این مسیر grant مدیریتی جدید ندارد؛ سیاست مستقل مالکیت، ویرایش و بررسی بدون تغییر است. رفتار لغو انتشار و جریان در حال انتقال همان سیاست مسیر صوت عمومی است. تست MariaDB و مرورگر واقعی انجام نشده است.


### ترتیب اپیزودهای مجاور
پیمایش قبلی/بعدی تنها میان انتشارهای فعلی و بر اساس رتبه ایجاد اپیزود است؛ داده یا دسترسی خصوصی جدیدی ارائه نمی‌کند و grantهای مدیریتی تغییر نکرده‌اند. تست SQL در SQLite و mock انجام شد؛ MariaDB واقعی و هم‌زمانی انتشار بررسی نشده‌اند.

### متادیتا و مرتبط‌های پادکست عمومی
جزئیات عمومی فقط مرتبط‌های انتخاب‌شده در نسخه منتشرشده مبدأ را برمی‌گرداند که مقصدشان همچنان منتشرشده است؛ اطلاعات نسخه کاری یا کلید فایل منتشر نمی‌شود. مسیر عمومی `GET /api/v1/podcasts/:id/social-cover` تنها کاور انتشار فعلی را به JPEG تبدیل می‌کند و هم‌زمانی تبدیل در هر process به دو محدود است. grant جدید یا تغییری در مجوزهای مدیریت، مالکیت و بررسی وجود ندارد. مانند سایر رسانه‌ها لغو انتشار برای درخواست بعدی بررسی می‌شود؛ MariaDB و تغییر انتشار هم‌زمان در محیط واقعی آزموده نشده‌اند.

### ترتیب جدیدترین متاکست‌ها
فهرست عمومی همچنان فقط انتشارهای فعلی و اطلاعات حداقلی را ارائه می‌کند؛ ترتیب بر اساس رتبه ایجاد اپیزود به شکل نزولی است و انتشار دوباره نسخه ویرایش‌شده جای اثر قدیمی را در ابتدای فهرست قرار نمی‌دهد. مجوز یا دامنه دسترسی تغییر نکرده و تست MariaDB واقعی انجام نشده است.

### کارت‌های عریض مرتبط
در پاسخ جزئیات عمومی، هر پادکست مرتبط منتشرشده علاوه بر شناسه و عنوان و نام عمومی ضبط‌کننده، شماره اپیزود محاسبه‌شده در میان انتشارهای فعلی را برمی‌گرداند. نسخه کاری و فایل خصوصی افشا نمی‌شود و مجوزهای مدیریت تغییری نکرده‌اند. کوئری رتبه‌بندی روی انتشارهای فعلی اجرا می‌شود؛ MariaDB واقعی و ظرفیت production بررسی نشده‌اند.

### باز کردن دستی پلیر عمومی
باز شدن پلیر عمومی اکنون نیازمند انتخاب کاربر است. هیچ endpoint یا مجوز جدیدی ایجاد نشده و دسترسی صوت، کاور و همسایه‌ها همچنان محدود به نسخه منتشرشده است؛ نقش‌ها و مجوزهای مدیریتی تغییر نکرده‌اند.

### ترتیب بخش‌های جزئیات پادکست
جابه‌جایی نمایشی تگ‌ها به زیر پادکست‌های مرتبط، تغییری در API، داده‌ها یا مجوزها ایجاد نمی‌کند.

### پخش مستقیم از صفحه عمومی
دکمه پخش با کلیک کاربر از همان صوت عمومی نسخه منتشرشده استفاده می‌کند؛ مجوز، endpoint، دامنه دسترسی و سیاست بررسی محتوا تغییر نکرده است.

### مرحله اول دیدگاه‌ها
فقط دسترسی به صفحه خالی `/admin/comments` برای Owner یا ادمین دارای `podcasts:update` مطابق نمایش آپلود پادکست مجاز است؛ سایر ادمین‌ها حتی با `podcasts:approve` بدون این مجوز دسترسی ندارند. هیچ API دیدگاه و هیچ مجوزی برای خواندن، تأیید، ویرایش یا حذف آن ایجاد نشده است. قبل از فعال‌سازی باید مجوزهای عملیاتی و تفکیک CMS/LMS در سرور تعریف و تست شوند. جداول مقصد مقاله و دوره هنوز متصل نشده‌اند. حذف‌های درختی و حذف حساب با دیدگاه نیز هنوز پیاده‌سازی نشده‌اند؛ کلیدهای محدودکننده تا آن زمان مانع حذف ارجاع‌دار می‌شوند. migration آماده است و روی MariaDB اجرا نشده است.

### ظاهر عمومی دیدگاه‌ها
باکس دیدگاه در صفحه پادکست صرفاً نمایشی است؛ دکمه ثبت غیرفعال و هیچ خواندن یا نوشتن دیدگاهی فعال نیست. مجوز یا endpoint جدیدی اضافه نشده و migration دیدگاه‌ها اجرا نشده است.

### فرم نمایشی ثبت دیدگاه
باز کردن فرم یک تعامل صرفاً محلی است؛ ارسال همچنان غیرفعال بوده و endpoint، مجوز تازه یا عملیات روی داده ایجاد نشده است. قبل از فعال‌سازی باید احراز هویت، تفکیک مجوزها، کنترل تأیید و حذف زیرشاخه در سرور پیاده‌سازی شود.

### بررسی نشست در رابط دیدگاه
فرم مشترک برای مهمان پیام ورود نشان می‌دهد، اما هیچ API دیدگاهی متصل نیست و این بررسی سمت مرورگر کنترل امنیتی نیست. تصمیم انتشار مستقیم نویسنده پادکست و صف سایر افراد ثبت شد؛ هنوز در سرور پیاده‌سازی نشده است. دسترسی‌ها و schema تغییری نکرده‌اند و ارسال همچنان غیرفعال است. قبل از فعال‌سازی باید کنترل نشست و مالکیت سروری، سیاست انتشار و حذف درختی و مجوز بررسی مستقل کامل و تست شوند.

### کارت دیدگاه
کامپوننت جدید کارت دیدگاه صرفاً نمایشی و بدون اتصال به داده یا endpoint است؛ هیچ تغییر مجوز یا دسترسی ایجاد نمی‌کند. احراز نویسنده و ضبط‌کننده، نمایش نسخه عمومی و بررسی دیدگاه همچنان نیازمند پیاده‌سازی و کنترل سروری‌اند.

### حذف درخت دیدگاه
در حذف حساب و حذف پادکست، پاک‌سازی دیدگاه‌های پادکست و زیرشاخه‌ها در همان تراکنش و پیش از حذف والد انجام می‌شود؛ سیاست‌های دسترسی حذف حساب و پادکست تغییری نکرده‌اند. ثبت دیدگاه هنوز فعال نیست و نویسنده آینده باید قبل از درج، حساب و پادکست را در تراکنش قفل و مجوز/انتشار را بررسی کند. وجود migration 0021 بر اساس اعلام کاربر است و مستقلاً تأیید نشده؛ SQLite و mock آزمایش شده و MariaDB واقعی و هم‌زمانی بررسی نشده‌اند.

### هسته داخلی ثبت دیدگاه پادکست
هسته داخلی با قفل نشست و حساب و پادکست منتشرشده، نویسنده واقعی را در سرور بررسی می‌کند؛ وضعیت و هویت از درخواست پذیرفته نمی‌شود. این هسته هیچ route عمومی ندارد و به‌تنهایی محدودیت نرخ و CSRF ایجاد نمی‌کند. تا اتصال مسیر محافظت‌شده و تکمیل مجوزهای بررسی و آزمون‌ها ثبت واقعی فعال نیست؛ MariaDB واقعی آزمایش نشده است.

### حذف اطلاعات بررسی دیدگاه
migration آفلاین 0022 طبق درخواست سه ستون هویت بررسی‌کننده، زمان و دلیل رد را حذف می‌کند؛ عملیات حذف داده دائمی است و migration در این محیط اجرا نشده است. نقش‌ها و مجوزهای موجود تغییری نکرده‌اند؛ مجوزهای مستقل خواندن و مدیریت صف و کنترل سروری پیش از اتصال API باید تکمیل شوند.

### مجوز مستقل بررسی دیدگاه پادکست
`comments:podcasts:review` پیش‌فرض خاموش است؛ Owner یا ادمین فعال با این مجوز می‌تواند صف و دیدگاه‌های منتشرشده پادکست را ببیند، تأیید یا ویرایش کند یا درخت را حذف کند. بررسی یا تغییر دیدگاه خود ممنوع است. حساب و نشست و مجوز در هر عملیات خصوصی مجدداً در تراکنش کنترل و با تغییر مجوز هماهنگ می‌شوند. ارسال عمومی نیازمند نشست فعال، CSRF، origin مجاز و محدودکننده مشترک ۱۲ درخواست بر حساب در ساعت است؛ وضعیت و نویسنده قابل تعیین از درخواست نیستند. خواندن عمومی فقط زنجیره تأییدشده و پادکست منتشرشده را بازمی‌گرداند. MariaDB و مرورگر واقعی این قابلیت هنوز آزمایش نشده‌اند و حوزه مقاله/دوره فعال نیست.

تغییر نمایش خودکار پاسخ‌ها فقط وجود پاسخ تأییدشده در همان درخت عمومی را نشان می‌دهد و اطلاعات دیدگاه‌های در انتظار را افشا نمی‌کند؛ مجوزهای صف، ویرایش و حذف تغییری نکرده‌اند. MariaDB واقعی برای تغییر query جدید تست نشده است.

شمارنده جدید دیدگاه‌های منتشرشده در همان API خصوصی مدیریت و پس از کنترل نشست و مجوز مستقل بررسی محاسبه می‌شود؛ شمارش به دیدگاه‌های تأییدشده پادکست‌های دارای انتشار محدود است. سیاست مجوزها تغییر نکرده است.

برای حذف دیدگاه تأیید تایپی نام نویسنده در دیالوگ مشترک سمت کاربر اضافه شد؛ این تأیید جایگزین نشست، CSRF یا مجوز مستقل سرور نیست. خروجی فهرست مدیریت عنوان پادکست و داده‌های غیرضروری والد و زمان را دیگر برنمی‌گرداند؛ شناسه پادکست برای کنترل عملیات حفظ شده است.

حذف یا ویرایش دیدگاه حتی برای دیدگاه خود شخص فقط با نشست معتبر و مجوز مستقل `comments:podcasts:review` یا Owner مجاز است؛ صرف نویسنده بودن مجوزی ایجاد نمی‌کند. بررسی‌کننده همچنان نمی‌تواند دیدگاه خود را تأیید کند. حذف کل زیرشاخه در تراکنش و با قفل پادکست انجام می‌شود.

تصویر نویسنده دیدگاه عمومی تنها از مسیر وابسته به پادکست و دیدگاه منتشرشده قابل دریافت است؛ زنجیره کامل والدها و انتشار پادکست بررسی می‌شود و کلید فایل در خروجی عمومی فاش نمی‌شود. دیدگاه‌های در انتظار و پاسخ‌های زیر والد غیرعمومی دسترسی عمومی به عکس ایجاد نمی‌کنند. مجوزهای مدیریت دیدگاه تغییر نکرده‌اند.

ثبت پاسخ جدید صرفاً برای دیدگاه اصلی تأییدشده همان پادکست مجاز است؛ پاسخ به پاسخ با `PARENT_UNAVAILABLE` رد می‌شود. داده‌های قدیمی تو‌در‌تو حذف یا جابه‌جا نمی‌شوند و زنجیره کامل آن‌ها همچنان برای خواندن عمومی و تصویر نویسنده بررسی می‌شود؛ مجوزهای مدیریت تغییر نکرده‌اند.

مسیر `GET /api/v1/admin/comments/:id` برای جزئیات دیدگاه فقط با نشست معتبر و مجوز مستقل `comments:podcasts:review` یا Owner در تراکنش اجازه دریافت دارد و به دیدگاه‌های پادکست منتشرشده محدود است؛ داده‌های محتوای پادکست از API عمومی همان پادکست دریافت می‌شوند. شناسه کاربر، اطلاعات تماس و کلید فایل در پاسخ جزئیات بازگردانده نمی‌شوند.

جزئیات خصوصی پاسخ اکنون متن و نام نویسنده دیدگاه والد همان پادکست را نیز فقط به بررسی‌کننده مجاز برمی‌گرداند. عملیات `reject` مانند تأیید نیازمند نشست، CSRF و مجوز مستقل بررسی است و تحت قفل وضعیت در انتظار را مجدداً بررسی می‌کند؛ رد، حذف تراکنشی دیدگاه و کل زیرشاخه است و وضعیت منتشرشده را نمی‌توان از مسیر رد حذف کرد.

### Podcast comment pinning
- Only the active, authenticated recorder (`podcasts.author_id`) of the same published podcast can pin or unpin its approved root comments; Owner, administrators and other users gain no override from their role. Both the capability check and mutation recheck the active session and actual author in a transaction. The mutation uses CSRF protection, an independent rate-limit scope and the podcast row lock. A podcast has at most one pin; pinning another replaces it. Unpin explicitly targets the selected comment so a stale request cannot remove a different pin.
- Public readers see the pin and its complete visible reply tree; existing public-ancestor checks still apply. Deleting the comment or podcast removes the pin via foreign keys. This requires migration `0023_minor_gwen_stacy.sql`; it is prepared, not executed. Migration `0022` precedes it in the journal and its execution has not been confirmed; review the destructive migration and take a backup before any deployment/migration.

- `GET /api/v1/admin/comments/count` تعداد ردیف‌های pending همان صف پادکست‌های منتشرشده را فقط به Owner یا ادمین دارای `comments:podcasts:review` با نشست فعال بازمی‌گرداند؛ این شمارنده مجوز جدیدی ایجاد نمی‌کند و قواعد تصمیم‌گیری از جمله ممنوعیت تأیید دیدگاه خود را تغییر نمی‌دهد.

- پیش از نصب جدول پین، endpoint تعیین دسترسی پس از بررسی نشست و مالکیت `canPin:false` برمی‌گرداند و تغییر پین به‌طور کنترل‌شده ناموجود است؛ دریافت عمومی دیدگاه‌ها تنها در صورت نبود دقیق جدول پین بدون آن ادامه می‌یابد. سایر خطاهای دیتابیس پنهان نمی‌شوند و مجوزها تغییری نکرده‌اند.

### یکپارچه‌سازی مجوز دیدگاه پادکست (جایگزین توضیحات قدیمی بالا)
- مجوز مستقل `comments:podcasts:review` از کاتالوگ حذف شد. Owner یا ادمین فعال دارای `podcasts:update` به منو، فهرست، شمارنده، جزئیات و عملیات بررسی، ویرایش و حذف دیدگاه‌های پادکست دسترسی دارد؛ بررسی نشست و نقش و مجوز همچنان در تراکنش سرور انجام می‌شود. تأیید دیدگاه خود ممنوع است؛ ویرایش/حذف دیدگاه خود مجاز است و حذف همه زیرشاخه را حذف می‌کند.
- مجوزهای `podcasts:approve`، `podcasts:delete` و `podcasts:edit-others` به‌تنهایی دسترسی دیدگاه نمی‌دهند. پین دیدگاه همچنان فقط برای ضبط‌کننده واقعی همان پادکست است.
- ردیف قدیمی مجوز دیدگاه در DB بدون تغییر و بدون اعطای دسترسی نادیده گرفته می‌شود و در تعداد مجوزها لحاظ نمی‌شود؛ به `podcasts:update` تبدیل نمی‌شود. ادمینی که فقط مجوز قدیمی را دارد دسترسی دیدگاه را از دست می‌دهد و Owner در صورت نیاز باید مجوز مدیریت پادکست را به او بدهد. ادمین‌هایی که هم‌اکنون `podcasts:update` دارند دسترسی مدیریت دیدگاه دریافت می‌کنند؛ Owner باید پیش از استقرار اعضای دارای این مجوز را بازبینی کند. تغییری در schema یا migration لازم نیست؛ فرانت‌اند و بک‌اند باید هماهنگ مستقر شوند.

### مجوز مستقل کنونی بررسی دیدگاه (ملاک فعلی و جایگزین بخش‌های تاریخی بالا)
- دسترسی منو، دو تب، شمارنده، جزئیات و عملیات دیدگاه فقط برای Owner یا ادمین فعال با نشست معتبر و مجوز مستقل `comments:podcasts:moderate` است. مجوز به‌صورت پیش‌فرض خاموش است و فقط Owner آن را واگذار یا لغو می‌کند. سایر مجوزهای پادکست از جمله `podcasts:update` دسترسی دیدگاه نمی‌دهند. بررسی مجوز و نشست در هر عملیات داخل تراکنش تکرار می‌شود؛ CSRF و ممنوعیت تأیید دیدگاه خود حفظ شده‌اند.
- برای جلوگیری از فعال شدن ناخواسته دسترسی‌های قدیمی، کلید بازنشسته `comments:podcasts:review` همچنان نادیده گرفته می‌شود و به مجوز جدید تبدیل نمی‌شود. Owner باید مجوز جدید را عمداً برای افراد موردنظر فعال کند؛ دارندگان مجوز مدیریت پادکست به‌تنهایی دیگر دسترسی ندارند. پین همچنان فقط در اختیار ضبط‌کننده همان پادکست است. در حال حاضر فقط دیدگاه‌های پادکست پیاده‌سازی شده‌اند.
- schema تغییری ندارد و migration اجرا نشده است؛ فرانت‌اند و بک‌اند باید هماهنگ مستقر شوند. MariaDB و مرورگر واقعی بررسی نشده‌اند.

### مدیریت دیدگاه‌های محتوای خود و پاسخ در صف (سیاست فعلی)
- Owner و ادمین فعال دارای `comments:podcasts:moderate` همچنان به همه دیدگاه‌های پادکست دسترسی دارند. ادمین فعال دارای `podcasts:update` بدون مجوز بررسی دیدگاه فقط دیدگاه‌های پادکست‌هایی را که ضبط‌کننده واقعی آن‌هاست، شامل صف و جزئیات و عملیات بررسی، ویرایش و حذف، می‌بیند؛ این محدودیت در سرور و در همه خواندن‌ها و تغییرات اعمال می‌شود. مدرس، کاربر عادی و مجوزهای دیگر به‌تنهایی این دسترسی را ندارند. فرد دارای هر دو مجوز به کل دیدگاه‌ها و فیلتر دیدگاه‌های محتوای خود دسترسی دارد.
- پاسخ به دیدگاه در انتظار، پس از تأیید جداگانه، دیدگاه و پاسخ را در یک تراکنش منتشر می‌کند. نویسنده پاسخ هویت واقعی نشست است؛ فقط ضبط‌کننده واقعی نشان ضبط‌کننده دریافت می‌کند. تأیید دیدگاه خود، انتشار بدون پادکست عمومی یا با اجداد غیرعمومی و عملیات با نشست/مجوز نامعتبر ممنوع است. محدودیت نرخ ارسال دیدگاه، CSRF و جلوگیری از بازپخش خودکار پابرجاست. مقاله و دوره هنوز فعال نشده‌اند؛ migration اجرا یا اضافه نشده است.

### نشان پاسخ‌دهنده عمومی
برای پاسخ عمومی، نقش مدیریتی کنونی حساب فعال از مالک واقعی پلتفرم یا انتصاب admin سمت سرور تعیین می‌شود؛ در صورت داشتن هر دو نقش مدیریتی Owner اولویت دارد. نشان ضبط‌کننده مستقلاً با مالک واقعی همان پادکست سنجیده می‌شود و ممکن است در کنار نشان مدیریتی بیاید. این داده صرفاً نمایشی و برای پاسخ‌هاست، مجوز جدیدی ایجاد نمی‌کند و عزل نقش در نمایش بعدی اعمال می‌شود. داده نقش از درخواست کاربر پذیرفته نمی‌شود؛ خواندن عمومی همچنان محدود به دیدگاه‌ها و اجداد منتشرشده است. نیاز به migration نیست.

### نشان نقش در تمام دیدگاه‌ها (سیاست فعلی)
نشان نقش حساب فعال برای همه دیدگاه‌های عمومی، اعم از دیدگاه اصلی و پاسخ، نمایش داده می‌شود: مالک واقعی با عنوان «مدیر» و ادمین با عنوان «ادمین». Owner در صورت داشتن هر دو نقش اولویت دارد و نشان ضبط‌کننده مستقل است و می‌تواند هم‌زمان نمایش یابد. نقش همچنان از داده سرور و به‌صورت فعلی تعیین می‌شود؛ مجوزها و سیاست انتشار تغییری نکرده‌اند.

### اولویت فعلی نمایش نشان دیدگاه
برای دیدگاه اصلی و پاسخ، اگر نویسنده ضبط‌کننده واقعی همان پادکست باشد، در رابط فقط نشان ضبط‌کننده نمایش داده می‌شود؛ در غیر این صورت نشان مدیریتی (در صورت وجود) یا کاربر دیده می‌شود. این اولویت صرفاً نمایش است و نقش‌ها، مجوزها، API و سیاست انتشار تغییری نکرده‌اند. محتوای مقاله و دوره همچنان پیاده‌سازی نشده است.
