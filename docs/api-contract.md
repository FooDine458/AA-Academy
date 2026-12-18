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
Auth: session
Request: `{}`
Response: `200` empty body; revokes the refresh token and clears both cookies.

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
Response: `201 { "reference": "ENR-YYYY-NNNNNN", "studentId": "STU-YYYY-NNNNN" }` (student IDs are 5 digits per the domain rule, e.g. `STU-2026-00042`). Checks the offering is published, the deadline has not passed, capacity/waitlist and duplicate enrollment. Creates or matches a Student by verified email (D5; `STU-` issued at first enrollment), sends the confirmation email and stores `paymentStatus: "not_required"` in Phase 1.
Errors: `400 { "errors": { field: key } }` with keys `courseRequired`, `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; `404 { "code": "course_not_found" }`; `409 { "code": "already_enrolled" | "course_full" | "registration_closed" }`.

### GET /api/me/profile

Status: draft
Auth: student session
Request: none
Response: `200 { "profile": { "studentId", "name", "email", "phone", "organization", "position" } }`. For a student with no saved profile yet return empty strings for the editable fields, or 404 (the frontend tolerates both).
Errors: `401 { "code": "unauthorized" }`.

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

## Other endpoints

Public catalog, inquiry, admin and event endpoints are not part of T4.1; add them here as they are agreed.
