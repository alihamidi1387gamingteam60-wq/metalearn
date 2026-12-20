# MetaLearn project context

Status: repository audit and proposed design, 2026-12-20. A backend package has been initialized with mysql2 only; **no API, database schema or real authentication has been implemented.** Future contributors should read this and `DESIGN_NOTES.md` before architectural changes. Where old design notes conflict internally, inspect current code and ask the owner before changing appearance.

## Product and scope
MetaLearn is intended to grow from the existing Next.js portfolio into an educational platform. Keep the root frontend intact, in the existing Git repository; add an independently managed `backend/` Express modular monolith only after configuration and authorization. No frontend relocation, workspace manager, microservices or separate role applications. Preserve RTL/LTR, theme, animations, existing controls, accessibility and SPA routing.

Current milestone: identity, verified contacts, local and Google sign-in, recovery and sessions. Deferred: actual LMS, authoring, publishing, payments, analytics, administrative UI and fine-grained authorization. They are not implemented merely because this document describes them.

## Product domains and boundaries
- IAM: users, credentials, contacts, external identities, sessions, account status, roles and eventual permissions.
- LMS: courses, lessons, teams, enrollments, progress, assessments, certificates and teaching support. Course authoring/LCMS owns educational structure and lesson resources, including lesson audio.
- Publishing CMS: public articles, standalone podcasts, public pages, categories, editorial and SEO metadata/media. File format alone does not determine ownership.
- Website management: supported navigation, pages, banners, sliders, homepage and metadata configuration, not arbitrary code/CSS/JS editing.
- Commerce/finance: future orders, payments, refunds, invoices, coupons, payouts and financial reports.
- Analytics/reporting: separate analytical data from operational records, audit logs and security logs.
- Platform operations: future security settings, delegation, configuration, audit and operational management.

## Workspaces and vocabulary
One account has one internal user ID and additive `user`, `teacher`, `admin`, `owner` role assignments. Every account receives `user`. A `teacher` also has the effective baseline capabilities of `user`: this is the only role-inheritance rule, not a general privilege hierarchy. Other roles are additive and independently granted: an admin may also be a teacher if separately approved, but admin or owner does not automatically grant teacher access. Teacher approval is independent of learning; owner and admin use the same admin workspace. A primary owner is protected and bootstrapped privately, never through public signup. Admins have broad operational read access in the future, but no implicit sensitive writes, finance, privilege escalation or management of other admins/owners. The owner grants administrative permissions; only the owner and specifically authorized admins may grant the predefined teacher-content set.

Public `/`; learner `/dashboard` (my-courses, progress, orders, transactions, wishlist, profile, security); teacher `/teacher` (courses, students, support, own articles/podcasts, profile); admin `/admin` (users, teachers/applications, courses/enrollments, content, website, commerce, analytics, access, settings). These workspaces are **planned**, not created now. Normal registration/login returns to `/`; Google is a same-tab external redirect. Internal transitions remain SPA navigation.

Role = additive broad responsibility; permission = application-defined enforceable action; permission set = named bundle of permissions; scope = boundary on an action/resource; policy = backend decision over role, permissions, attributes and relationships; enrollment = learner-to-course relationship, not a global learner role; teacher profile = approved instructor identity and status, not account completeness. A teacher/admin/owner can independently enroll and learn. `TEACHER_CONTENT_CREATOR` is a predefined permission set for own articles/podcasts/media, not a new role or website-management grant. See `architecture/FUTURE_AUTHORIZATION_MODEL.md`.

## Current technology and development rules
Frontend: Next.js 16.4.6, React 19.3.1, TypeScript 5.9.3, Tailwind 3.4.19; root npm lock belongs to frontend. App Router pages in `src/app`; shared UI `src/components`; product code `src/features`; constants/hooks/helpers in their current locations. Existing courses and search read `src/features/courses/courses.data.ts`; future LMS integration should replace the data boundary without duplicating cards or search behavior. Current frontend auth is a UI mock, not proof of identity. `README.md` has older references including a removed loading file; code is authoritative.

Proposed backend: Node LTS, Express, strict TypeScript, MySQL/mysql2, Drizzle ORM/Kit, Joi, Passport for JWT, Argon2id, Resend, and Faraz SMS behind an adapter. mysql2 is installed in the independent backend package; other backend components remain proposed. The owner chose SMS-only security notifications; email verification and email recovery messages are still to be delivered with Resend. OAuth strategy selection remains a security gate; see security baseline. Separate npm lock and tsconfig. Root `tsconfig.json` currently includes `**/*.ts(x)` and must exclude `backend/**` when backend is introduced; root ESLint currently traverses `.` and needs a similarly deliberate boundary. `.gitignore` currently ignores `.env*` while allowing `.env.example`; verify nested behavior before creating backend env files. No credentials in Git, documents, chat, or logs.

Document decisions and alternatives, use reviewed migrations and database constraints, deny by default, never treat frontend UI state as authorization, keep user changes, avoid speculative abstractions, and work in small verified vertical slices. Do not push, merge, apply migrations or change production data without authorization. Auth implementation requires explicit owner approval after Stage D.

## References and status
See [repository audit](implementation/REPOSITORY_AUDIT.md), [architecture](architecture/SYSTEM_ARCHITECTURE.md), [auth design](architecture/AUTHENTICATION_DESIGN.md), [security](architecture/SECURITY_BASELINE.md), [database](architecture/DATABASE_MODEL.md), [API](api/AUTH_API_CONTRACT.md) and [implementation plan](implementation/AUTH_IMPLEMENTATION_PLAN.md). Primary sources are linked in those documents. All backend flows, API and schema are **proposed**, not existing services.
