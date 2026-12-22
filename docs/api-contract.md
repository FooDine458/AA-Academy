# API contract

Source of truth for every endpoint between `frontend/` and `backend/`. Written in T0.10 (v0) and T4.1 (v1); approved by both in a PR.

## Conventions

- Base path: `/api`
- Status of each endpoint: `draft`, `agreed` or `ready` (frontend uses MSW mocks until `ready`).
- JSON request and response bodies unless noted. Errors are JSON `{ "code": "..." }` or field errors `{ "errors": { "<field>": "<key>" } }`.
- Session cookies: `aa_access` (15 minutes) and `aa_refresh` (rotating, hashed in DB; `remember` controls lifetime). Both `httpOnly`, `Secure`, `SameSite=Lax`, **`Path=/`** so the frontend proxy and middleware can see a session on `/account` and `/admin`. Tokens never reach JavaScript. Any protected endpoint returns 401 when the access token is expired so the client can refresh once.
- Field-error keys are the Zod messages in the frontend schema named per endpoint (`Auth.errors`, `Enroll.errors`, `Account.errors`); the frontend maps keys to localized messages.

## Endpoint template

```
### METHOD /api/path
Status: draft
Auth: public | student | coordinator | admin
Request: params, query, body
Response: 200 shape
Errors: code and meaning
```

## Phase 1 public content endpoints (T2.1, T2.2, T2.4b draft)

> Status: endpoints below are **draft**. Frontend proposal from T2.1, T2.2 and T2.4b; backend to review, complete and mark `agreed`/`ready`. Public, no auth. Lists return the object wrappers the frontend expects; public pages continue to read local fixtures until the backend endpoints are ready (T2.10, T3.8).

### GET /api/events

Status: draft
Auth: public
Request: none.
Response: `200 { "events": [{ "slug", "title", "category": "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", "type", "startsAt", "endsAt", "venue", "summary", "description": string[] }] }`. Upcoming events first (soonest first), then past events (most recent first). Deleted events are excluded.

### GET /api/trainers

Status: draft
Auth: public
Request: none.
Response: `200 { "trainers": [{ "id": "TRN-YYYY-NNNNN", "name", "category", "headline", "role", "expertise", "photoUrl": string|null }] }`. Public fields only (no email or phone); deleted trainers excluded.

### GET /api/events/:slug

Status: draft
Auth: public
Response: `200 { "event": Event }` with the fields of one item from `GET /api/events`.
Errors: `404 { "code": "event_not_found" }` (unknown or deleted).

### GET /api/trainers/:id

Status: draft
Auth: public
Response: `200 { "trainer": { ...fields from GET /api/trainers, "bio", "credentials": string[], "courses": [{ "code", "title" }] } }`. `courses` lists published offerings only. No email or phone.
Errors: `404 { "code": "trainer_not_found" }`.

### GET /api/courses

Status: draft
Auth: public
Request: `featured=true` for the Home hero (the featured published offering, if any), or the catalog filters, all optional: `q`, `category` (`AI|LAW|TAX|HR|IT|BUS`), `format` (`in_person|hybrid|online_live`), `level` (repeatable: `preliminary|intermediate|advanced|expert`), `duration` (repeatable: `short|long`), `from`, `to` (`YYYY-MM-DD`), `minFee`, `maxFee`, `trainer` (`TRN-YYYY-NNNNN`), `lang` (repeatable: `km|en|km_en`), `audience` (repeatable: `sme|startup|owner`), `avail` (repeatable: `open|few|waitlist|certificate`), `sort` (`start|newest|fee|code`), `page` (9 per page). Unknown or malformed values are ignored; `page` is clamped.
Response: `200 { "courses": CourseItem[], "total", "page", "totalPages", "categoryCounts": { "AI": n, ... } }`.
`CourseItem`: `{ code, title, category, level, part: 1|2|3|null, durationKind: "short"|"long", durationLabel, mode, startsAt, endsAt, deadline, venue, trainer: { id, name }|null, fee, status: "open"|"few"|"waitlist"|"closed", seatsLeft: number|null, language, audience: string[], certificate, summary }`. The Home hero only needs `code` and `title`.
Notes: only published, non-deleted offerings. **The API sets `status` to `closed` once `deadline` has passed**; the frontend shows the status it receives and does not compare dates. The `waitlist` filter also returns closed offerings.

### GET /api/courses/:code

Status: draft
Auth: public
Response: `200 { "course": { ...CourseItem, "trainer": { id, name, role, expertise }|null, "objectives": [{ title, text }], "agenda": [{ time, title, text }], "audiences": string[], "batches": [{ code, startsAt, endsAt, durationLabel, deadline, status, seatsLeft }] } }`. `agenda` is for webinars (`mode: "online_live"`); `batches` are the other offerings of the same course.
Errors: `404 { "code": "course_not_found" }` (unknown, draft, archived or deleted).

### POST /api/inquiries

Status: draft
Auth: public
Request: `{ name, email, phone, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km" }`. `phone` may be an empty string.
Response: `201 { "id": "INQ-YYYY-NNNNN" }`. Stored as an open inquiry for `GET /api/admin/inquiries`; sends the Academy notification (T5.9).
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneInvalid`, `topicRequired`, `messageTooShort`, `messageTooLong`; `429` rate limited.

---

## Phase 1 auth, account and enrollment endpoints (T4.1 draft)

> Status: all endpoints below are **draft** — frontend proposal from T4.3, T4.4, T4.6, T4.8 and T4.9; backend to review, complete and mark `agreed`/`ready`.

### POST /api/auth/register

Status: draft
Auth: public
Request: `{ name, email, password, linkGuestEnrollments: boolean, locale: "en" | "km" }`
Response: `202` empty body for both new and existing email addresses. For an existing email, send the account owner a notice instead of creating a duplicate. When `linkGuestEnrollments` is true, start the T4.9 email OTP flow after the email is verified.
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `tooLong`, `emailInvalid`, `passwordTooShort`, `passwordTooLong`; `429` rate limited.

### POST /api/auth/login

Status: draft
Auth: public
Request: `{ email, password, remember: boolean }`
Response: `200 { "user": { "id", "name", "email", "role" } }` and sets both session cookies; `remember` sets the refresh-cookie lifetime.
Errors: `400` field errors (`emailInvalid`, `passwordRequired`); `401 { "code": "invalid_credentials" }`; `403 { "code": "email_not_verified" }` (show a resend link); `429 { "code": "too_many_attempts" }`.

### POST /api/auth/refresh

Status: draft
Auth: refresh cookie
Request: empty body
Response: `200` empty body and rotates the refresh token, setting fresh cookies.
Errors: `401 { "code": "unauthorized" }`; clears cookies.

### POST /api/auth/logout

Status: draft
Auth: session, or the refresh cookie alone
Request: `{}`
Response: `200` empty body; revokes the refresh token and clears both cookies. Should also work when only `aa_access` has expired; the frontend refreshes once on a 401 and retries.

### GET /api/auth/me

Status: draft
Auth: session
Request: none
Response: `200 { "user": { "id", "name", "email", "role": "student" | "coordinator" | "admin" } }`
Errors: `401 { "code": "unauthorized" }`.

### POST /api/auth/verify-email

Status: draft
Auth: public (one-time token from the email)
Request: `{ token }`
Response: `200` empty body.
Errors: `400 { "code": "token_invalid" }` (expired, already used or unknown; verify links last 24 hours).

### POST /api/auth/verify-email/resend

Status: draft
Auth: public
Request: `{ email, locale }`
Response: `202` empty body always (no account enumeration).
Errors: `429` rate limited.

### POST /api/auth/forgot-password

Status: draft
Auth: public
Request: `{ email, locale }`
Response: `202` empty body always (no account enumeration).
Errors: `429` rate limited.

### POST /api/auth/reset-password

Status: draft
Auth: public (one-time token from the email)
Request: `{ token, password }`
Response: `200` empty body.
Errors: `400 { "errors": { password: key } }` (`passwordTooShort`, `passwordTooLong`); `400 { "code": "token_invalid" }` (expired, already used or unknown; reset links last 1 hour).

### GET /api/auth/google

Status: draft
Auth: public
Request: query `locale` (`en` | `km`, default `en`) and optional same-site `next` path.
Response: redirects to Google OAuth. The callback creates or matches the account by verified Google email (then D5 guest-enrollment matching applies), sets the same session cookies and redirects to `next` (same-site paths only) or `/<locale>`.
Errors: failures or cancellation redirect to `/<locale>/login?error=google`.

### POST /api/enrollments

Status: draft
Auth: public, or optional student session
Request: `{ courseCode, name, email, phone, organization, position, locale }`. Signed-in students are identified by the session; never take identity from the body email.
Response: `201 { "reference": "ENR-YYYY-NNNNNN", "studentId": "STU-YYYY-NNNNN" }` (student IDs are 5 digits per the domain rule, e.g. `STU-2026-00001`). Checks the offering is published, the deadline has not passed, capacity/waitlist and duplicate enrollment. Creates or matches a Student by verified email (D5; `STU-` issued at first enrollment), sends the confirmation email and stores `paymentStatus: "not_required"` in Phase 1.
Errors: `400 { "errors": { field: key } }` with keys `courseRequired`, `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; `404 { "code": "course_not_found" }`; `403 { "code": "forbidden" }` for a staff session (Coordinators and Admins do not enroll); `409 { "code": "already_enrolled" | "course_full" | "registration_closed" }`.

### GET /api/me/profile

Status: draft
Auth: student session
Request: none
Response: `200 { "profile": { "studentId", "name", "email", "phone", "organization", "position" } }`. For a student with no saved profile yet return empty strings for the editable fields, or 404 (the frontend tolerates both).
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for staff accounts, as on every `/api/me/*` endpoint.

### PATCH /api/me/profile

Status: draft
Auth: student session
Request: `{ name, phone, organization, position }` (email and `studentId` are read-only here).
Response: `200 { "profile": { "studentId", "name", "email", "phone", "organization", "position" } }`
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; `401`.

### GET /api/me/enrollments

Status: draft
Auth: student session
Request: none
Response: `200 { "enrollments": [{ "reference", "courseCode", "courseTitle", "category", "mode", "startsAt", "endsAt", "venue", "fee", "status", "enrolledAt" }] }` where `category` is `AI | LAW | TAX | HR | IT | BUS`, `mode` is `in_person | hybrid | online_live`, and `status` is `confirmed | pending | cancelled`. Newest first.
Errors: `401 { "code": "unauthorized" }`.

### POST /api/me/link-enrollments/request

Status: draft
Auth: student session
Request: `{}`
Response: `200 { "sentTo": email, "expiresInSeconds": 600 }`; emails a 6-digit OTP to the account email (D6).
Errors: `401`; `429 { "code": "too_many_requests" }`.

### POST /api/me/link-enrollments/confirm

Status: draft
Auth: student session
Request: `{ code: "123456" }`
Response: `200 { "linked": number }`; links every past guest enrollment whose verified email matches the account email and keeps the same `STU-` ID.
Errors: `400 { "errors": { code: "codeInvalid" } }`; `400 { "code": "otp_invalid" | "otp_expired" }`; `429 { "code": "too_many_attempts" | "too_many_requests" }`; `401`. OTPs expire after 10 minutes and allow 5 tries.

---

## Phase 1 admin users endpoints (T5.2 draft)

> Status: endpoints below are **draft** — frontend proposal from T5.2; backend to review, complete and mark `agreed`/`ready`.

### GET /api/admin/users

Status: draft
Auth: admin
Request: none
Response: `200 { "users": [{ "id", "name", "email", "role": "coordinator" | "admin", "createdAt" }] }`. Staff accounts only (Coordinators and Admins), newest first; students are not listed.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators.

### POST /api/admin/users

Status: draft
Auth: admin
Request: `{ name, email, role: "coordinator" | "admin", password }`
Response: `201 { "user": { "id", "name", "email", "role", "createdAt" } }`. Creates a staff account that can log in with the email and password. Email is stored lower-case and must be unique across active accounts (staff and students); an email freed by `DELETE /api/admin/users/:id` can be reused.
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `emailInvalid`, `roleInvalid`, `passwordTooShort`, `passwordTooLong`; `409 { "code": "email_taken" }`; `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators.

### DELETE /api/admin/users/:id

Status: draft
Auth: admin
Request: path `id`
Response: `200` empty body; deletes the staff account and revokes their sessions so they can no longer sign in. Admins cannot delete their own account.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators; `404 { "code": "user_not_found" }`; `409 { "code": "cannot_delete_self" }`.

---

## Phase 1 admin courses endpoints (T5.4 draft for T5.3)

> Status: endpoints below are **draft**. Frontend proposal from T5.4; backend to review, complete and mark `agreed`/`ready`. Roles follow D4: Admins and Coordinators read, create and edit drafts; only Admins edit published courses, publish, archive and delete. A webinar is a course with `mode: "online_live"` (D3).

`AdminCourse`: `{ id, code, title, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", level: "preliminary"|"intermediate"|"advanced"|"expert", part: 1|2|3|null, mode: "in_person"|"hybrid"|"online_live", durationKind: "short"|"long", durationLabel, startsAt, endsAt, deadline, capacity, trainerId: "TRN-YYYY-NNNNN"|null, venue, fee, language: "km"|"en"|"km_en", audience: ("sme"|"startup"|"owner")[], certificate, summary, status: "draft"|"published"|"archived", createdAt, updatedAt }`. Times are ISO 8601 with offset (Cambodia `+07:00`). `part` is required for preliminary and null otherwise. Fee is USD (D8).

`CourseInput` (create and update body): every `AdminCourse` field except `id`, `code`, `status`, `createdAt`, `updatedAt`. Validation errors use `400 { "errors": { field: key } }` with keys `titleRequired`, `titleTooLong`, `categoryInvalid`, `levelInvalid`, `partInvalid`, `modeInvalid`, `durationKindInvalid`, `durationLabelRequired`, `durationLabelTooLong`, `languageInvalid`, `audienceRequired`, `certificateInvalid`, `feeInvalid`, `summaryRequired`, `summaryTooLong`, `startsAtRequired`, `startsAtInvalid`, `endsAtRequired`, `endsAtInvalid`, `endsAtBeforeStart`, `deadlineRequired`, `deadlineInvalid`, `deadlineAfterStart`, `capacityInvalid`, `trainerInvalid`, `venueRequired`, `venueTooLong`.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students (and for Coordinators where noted).

### GET /api/admin/courses

Status: draft
Auth: admin, coordinator
Response: `200 { "courses": AdminCourse[] }`, every status except deleted, newest first.

### GET /api/admin/courses/code-preview

Status: draft
Auth: admin, coordinator
Request: query `category`, `level`, `year` (four-digit start year), `part` (preliminary only)
Response: `200 { "code": "AI2703-201" }`, the next unused code for that category and year (batch = highest batch in that category and year + 1, counting archived and deleted courses). A preview only; the code is assigned on save.
Errors: `400 { "code": "invalid_query" }`.

### GET /api/admin/courses/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "course": AdminCourse }`.
Errors: `404 { "code": "course_not_found" }` (also for deleted courses).

### POST /api/admin/courses

Status: draft
Auth: admin, coordinator
Request: `CourseInput`
Response: `201 { "course": AdminCourse }` with `status: "draft"` and a generated unique `code` (D1; DB unique constraint is the final check, retry on collision).

### PATCH /api/admin/courses/:id

Status: draft
Auth: admin (draft or published), coordinator (draft only)
Request: `CourseInput` (full replacement)
Response: `200 { "course": AdminCourse }`. A draft whose category, level, part or start year changes gets a new code; the old one stays reserved. A published course keeps its code.
Errors: `403 { "code": "forbidden" }` for Coordinators on published or archived courses and for anyone on archived courses; `404 { "code": "course_not_found" }`; `409 { "code": "code_locked" }` if category, level or part changes on a published course.

### POST /api/admin/courses/:id/publish

Status: draft
Auth: admin
Response: `200 { "course": AdminCourse }` with `status: "published"`.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`; `409 { "code": "invalid_status" }` unless the course is a draft.

### POST /api/admin/courses/:id/archive

Status: draft
Auth: admin
Response: `200 { "course": AdminCourse }` with `status: "archived"`; hidden from the public catalog, enrollments kept, read-only afterwards.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`; `409 { "code": "invalid_status" }` if already archived.

### DELETE /api/admin/courses/:id

Status: draft
Auth: admin
Response: `200` empty body. Soft delete: the course disappears from admin and public lists, and its code stays reserved forever.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`.

---

## Phase 1 admin trainers endpoints (T5.5 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.5; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators manage trainers (PLAN permissions table).

`AdminTrainer`: `{ id: "TRN-YYYY-NNNNN", name, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", headline, role, expertise, bio, credentials: string[], photoUrl: string|null, createdAt, updatedAt }`.

`TrainerInput` (create and update body): every `AdminTrainer` field except `id`, `createdAt`, `updatedAt`. Limits: name 120, headline 150, role 120, expertise 400, bio 2000, up to 10 credentials of 200 characters; `photoUrl` must be a URL returned by the upload endpoint. Validation errors use `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `categoryInvalid`, `headlineRequired`, `headlineTooLong`, `roleRequired`, `roleTooLong`, `expertiseRequired`, `expertiseTooLong`, `bioRequired`, `bioTooLong`, `credentialsTooMany`, `credentialTooLong`, `photoUrlInvalid`.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/trainers

Status: draft
Auth: admin, coordinator
Response: `200 { "trainers": AdminTrainer[] }`, deleted trainers excluded, sorted by name.

### GET /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "trainer": AdminTrainer }`.
Errors: `404 { "code": "trainer_not_found" }` (also for deleted trainers).

### POST /api/admin/trainers

Status: draft
Auth: admin, coordinator
Request: `TrainerInput`
Response: `201 { "trainer": AdminTrainer }` with a generated `TRN-YYYY-NNNNN` ID (unique, never reused).

### PATCH /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Request: `TrainerInput` (full replacement)
Response: `200 { "trainer": AdminTrainer }`.
Errors: `404 { "code": "trainer_not_found" }`.

### DELETE /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Response: `200` empty body. Soft delete: hidden from admin and public lists; the ID stays reserved.
Errors: `404 { "code": "trainer_not_found" }`; `409 { "code": "trainer_in_use", "courses": ["AI2601-101", ...] }` while any non-deleted course still has this trainer.

### POST /api/admin/uploads/trainer-photo

Status: draft
Auth: admin, coordinator
Request: `{ contentType: "image/jpeg"|"image/png"|"image/webp", size }` (size in bytes, at most 2 MB)
Response: `200 { "uploadUrl", "photoUrl" }`. The browser `PUT`s the file to `uploadUrl` (presigned R2/S3 URL, short expiry, content type and size enforced by the signature) and then saves `photoUrl` on the trainer.
Errors: `400 { "code": "photo_invalid" }`.

---

## Phase 1 admin registrations endpoints (T5.6 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.6; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view and update registrations (PLAN permissions table). In Phase 1 one course code is one offering, so the course filter is also the offering filter.

`AdminRegistration`: `{ reference: "ENR-YYYY-NNNNNN", status: "pending"|"confirmed"|"cancelled", enrolledAt, updatedAt, courseCode, courseTitle, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", startsAt, studentId: "STU-YYYY-NNNNN", name, email, phone, organization, position }`. `organization` and `position` may be empty strings. Timestamps are ISO 8601.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/registrations

Status: draft
Auth: admin, coordinator
Request: optional query `course` (course code), `status` (`pending|confirmed|cancelled`), `from` and `to` (`YYYY-MM-DD`, inclusive, compared with `enrolledAt` as a calendar day in Asia/Phnom_Penh). Unknown or malformed values are ignored.
Response: `200 { "registrations": AdminRegistration[] }`, newest `enrolledAt` first. Search by `ENR-`, name or email and CSV export run in the browser on this list (no paging in Phase 1).

### GET /api/admin/registrations/:reference

Status: draft
Auth: admin, coordinator
Response: `200 { "registration": AdminRegistration }`.
Errors: `404 { "code": "registration_not_found" }`.

### PATCH /api/admin/registrations/:reference

Status: draft
Auth: admin, coordinator
Request: `{ status: "confirmed" | "cancelled" }`. `pending` is only set by a new enrollment.
Response: `200 { "registration": AdminRegistration }` with the new status and `updatedAt`. Written to AuditLog (who, when, old and new status). No email is sent in Phase 1 (T5.9 has no status-change template).
Errors: `400 { "errors": { "status": "statusInvalid" } }`; `404 { "code": "registration_not_found" }`; `409 { "code": "invalid_status" }` when the registration already has that status; `409 { "code": "course_full" }` when confirming would go over the offering capacity (confirmed registrations count against capacity).

---

## Phase 1 admin students endpoints (T5.7 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.7; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view students and export CSV (PLAN permissions table). Read-only in Phase 1.

`AdminStudent`: `{ studentId: "STU-YYYY-NNNNN", name, email, phone, organization, position, createdAt, lastEnrolledAt, enrollmentCount }`. `createdAt` is when the `STU-` ID was issued (first enrollment, D5); `enrollmentCount` counts enrollments of every status. `organization` and `position` may be empty strings. Timestamps are ISO 8601.

`AdminStudentEnrollment`: `{ reference, status, enrolledAt, courseCode, courseTitle, category, startsAt }` (same meaning as in `AdminRegistration`).

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/students

Status: draft
Auth: admin, coordinator
Response: `200 { "students": AdminStudent[] }`, newest `createdAt` first. Search by `STU-`, name or email and CSV export run in the browser on this list (no paging in Phase 1).

### GET /api/admin/students/:studentId

Status: draft
Auth: admin, coordinator
Response: `200 { "student": AdminStudent, "enrollments": AdminStudentEnrollment[] }`, enrollments newest `enrolledAt` first.
Errors: `404 { "code": "student_not_found" }`.

---

## Phase 1 admin events endpoints (T5.8a draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.8a; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators manage events (PLAN permissions table). Events are list and detail only, with no sign-up (D12). The public `GET /api/events` (T2.2) should read the same records.

`AdminEvent`: `{ id: "evt-YYYY-NNNNN", slug, title, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", type, startsAt, endsAt, venue, summary, description: string[], createdAt, updatedAt }`. `description` is a list of paragraphs. Timestamps are ISO 8601 with offset; the admin form enters them in Cambodia time.

`EventRequest`: `{ title, category, type, startsAt, endsAt, venue, summary, description }`. Strings are trimmed. Limits: title 120, type 40, venue 160, summary 300, description 1 to 10 paragraphs of at most 2000 characters; `endsAt` must be after `startsAt`.

Validation errors: `400 { "errors": { field: key } }` with keys `titleRequired`, `titleTooLong`, `categoryInvalid`, `typeRequired`, `typeTooLong`, `startsAtInvalid`, `endsAtInvalid`, `endsBeforeStart` (on `endsAt`), `venueRequired`, `venueTooLong`, `summaryRequired`, `summaryTooLong`, `descriptionRequired`, `descriptionTooLong`.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students. Every change is written to AuditLog.

### GET /api/admin/events

Status: draft
Auth: admin, coordinator
Response: `200 { "events": AdminEvent[] }`, newest `startsAt` first, deleted events left out. Search and CSV export run in the browser (no paging in Phase 1).

### GET /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "event": AdminEvent }`.
Errors: `404 { "code": "event_not_found" }` (also for deleted events).

### POST /api/admin/events

Status: draft
Auth: admin, coordinator
Request: `EventRequest`.
Response: `201 { "event": AdminEvent }`. The API makes the `slug` from the title and the start year in Cambodia time (`tax-updates-breakfast-talk-2027`), adding `-2`, `-3` on a clash with any existing or deleted event. The slug never changes afterwards, so shared links keep working.

### PATCH /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Request: `EventRequest` (all fields). The slug is kept.
Response: `200 { "event": AdminEvent }`.
Errors: `404 { "code": "event_not_found" }`.

### DELETE /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Response: `200` empty body. Soft delete: the event disappears from admin and public lists, and its slug stays reserved.
Errors: `404 { "code": "event_not_found" }`.

---

## Phase 1 admin inquiries endpoints (T5.8b draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.8b; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators read and close/reopen contact form inquiries (PLAN permissions table).

`AdminInquiry`: `{ id, name, email, phone, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km", status: "open"|"closed", createdAt, updatedAt, closedAt: string|null }`. `phone` may be `""`. Timestamps are ISO 8601.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/inquiries

Status: draft
Auth: admin, coordinator
Request: optional query `status` (`open|closed`), `topic` (`training|events|membership|corporate|other`). Unknown or malformed values are ignored.
Response: `200 { "inquiries": AdminInquiry[] }`, newest `createdAt` first. Search and CSV export run in the browser (no paging in Phase 1).

### GET /api/admin/inquiries/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "inquiry": AdminInquiry }`.
Errors: `404 { "code": "inquiry_not_found" }`.

### PATCH /api/admin/inquiries/:id

Status: draft
Auth: admin, coordinator
Request: `{ status: "open" | "closed" }`.
Response: `200 { "inquiry": AdminInquiry }` with updated `status`, `updatedAt`, and `closedAt` (`null` when reopened). Written to AuditLog (who, when, old and new status).
Errors: `400 { "errors": { "status": "statusInvalid" } }`; `404 { "code": "inquiry_not_found" }`; `409 { "code": "invalid_status" }` when the inquiry already has that status.

---

## Phase 1 admin reports endpoint (T5.10 draft)

> Status: endpoint below is **draft**. Frontend proposal from T5.10; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view reports (PLAN permissions table).

### GET /api/admin/reports

Status: draft
Auth: admin, coordinator
Request: optional query `from` and `to` (`YYYY-MM-DD`, inclusive, compared in Asia/Phnom_Penh), `category` (`AI|LAW|TAX|HR|IT|BUS`), `groupBy` (`month|day`, default `month`). Unknown or malformed values are ignored.
Response: `200`
`{ "summary": { totalRegistrations, confirmedRegistrations, pendingRegistrations, cancelledRegistrations, newStudents, averageFillRate: number|null }, "byPeriod": [{ period, registrations, confirmed, pending, cancelled, newStudents }], "byCategory": [{ category, registrations, confirmed, pending, cancelled }], "byCourse": [{ courseCode, courseTitle, category, startsAt, courseStatus, capacity, confirmedSeats, periodTotal, periodConfirmed, periodPending, periodCancelled, fillRate }] }`
Notes: `period` is `YYYY-MM` (`groupBy=month`) or `YYYY-MM-DD` (`groupBy=day`) in Cambodia time, sorted oldest first. `newStudents` counts `STU-` records whose first enrollment falls in the period (D5). `byCourse` excludes deleted courses and drafts without registrations; `confirmedSeats` and `fillRate` (`confirmedSeats / capacity * 100`, 1 decimal) reflect total confirmed seats against offering capacity regardless of `from`/`to`, while `periodTotal`/`periodConfirmed`/`periodPending`/`periodCancelled` respect the filters.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students.

---

## Phase 1 admin dashboard endpoint (T5.11 draft)

> Status: endpoint below is **draft**. Frontend proposal from T5.11; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view the dashboard (PLAN permissions table).

### GET /api/admin/dashboard

Status: draft
Auth: admin, coordinator
Request: no parameters.
Response: `200`
`{ "today": Counts, "thisMonth": Counts, "latestRegistrations": [{ reference, status, enrolledAt, courseCode, courseTitle, category, studentId, name, email }], "closingSoon": [{ id, code, title, category, mode, startsAt, deadline, capacity, confirmedSeats, fillRate }] }`
where `Counts = { registrations, confirmed, pending, cancelled, newStudents }`.
Notes: `today` counts registrations enrolled on the current calendar day and `thisMonth` those enrolled since the 1st of the current month, both in Asia/Phnom_Penh. `newStudents` counts `STU-` records whose first enrollment falls in the period (D5). `latestRegistrations` holds the 5 most recent registrations, newest first. `closingSoon` holds up to 5 published (not draft, archived or deleted) offerings whose `deadline` has not passed, soonest deadline first; `confirmedSeats` counts every confirmed registration for that course and `fillRate` is `confirmedSeats / capacity * 100` (1 decimal, `0` when capacity is 0).
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students.

---

## Other endpoints

Public catalog, inquiry, admin and event endpoints are not part of T4.1; add them here as they are agreed.
