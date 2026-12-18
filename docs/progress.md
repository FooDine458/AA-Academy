# Progress log

Newest entry first. Use the handoff template in `AGENT.md`.

## 2026-12-18 09:25 | T5.2 add delete staff account (requested by Saifudine) | done (not pushed)

- Branch: feat/T5.2-admin-users
- Done: Admin can delete another staff account from `/admin/users`. Added an Actions column to the staff table with a red Delete button per row (labelled `Delete {name}`); the signed-in Admin's own row shows "Your account" instead of a Delete button. Clicking Delete opens a Radix confirmation dialog (`DeleteUserDialog.tsx`) with the person's name and email, focus starts on Cancel, Escape/Cancel close without deleting and return focus to that row's Delete button. Confirming calls `DELETE /api/admin/users/:id`, shows a status message, removes the row, and moves focus to "Add staff account". Errors: 409 `cannot_delete_self`, 403 forbidden and generic failure show alerts inside the dialog. CSV export and search/sort stay on the four data columns (Actions is not exported or searchable). Added draft `DELETE /api/admin/users/:id` to `docs/api-contract.md` and `deleteStaffUser` to `lib/api/client.ts`; new strings under `Admin.users.delete` and `Admin.users.deleted`/`columns.actions` in `messages/en.json`.
- Mocks: the dev mock staff store now also records deleted emails (`deletedEmails`) and handles DELETE (`/dev/mock-staff?id=`), which makes deleted accounts unable to sign in again and revokes existing sessions (`/api/auth/me` returns 401 and `/api/auth/me` + `/api/admin/users` treat deleted staff as signed out). `DELETE /api/admin/users/:id` is Admin-only: 401 without session, 403 for Coordinators/students, 409 `cannot_delete_self` if the Admin targets their own id, 404 `user_not_found` for unknown ids. Deleting a created account works across tabs/private windows like creating does; restarting the dev server resets to the 4 seed fixtures.
- Not done: real backend T5.2 endpoints (T5.2 stays unchecked in `PLAN.md` as BOTH with "frontend done, backend pending"); no edit/role-change for existing staff; no Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements the T5.2 draft endpoints (`GET`, `POST`, `DELETE`), or continue with T5.4 frontend course forms.
- Files touched: frontend/src/features/admin/users/{DeleteUserDialog.tsx,UsersScreen.tsx}, frontend/src/app/dev/mock-staff/route.ts, frontend/src/mocks/handlers.ts, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71), build ✓. Browser (headless Chrome, mock mode): 32/33 checks passed; the one "failure" was the pre-existing login-page hydration warning captured while logging in on the 375 run, admin-only pages logged no errors. Covered: 5 columns incl. Actions, 4 seed rows, own row shows "Your account" with no Delete button, labelled Delete buttons; CSV unchanged (no Actions column); create a disposable staff then confirm dialog details + focus on Cancel; Escape/Cancel keep the row and return focus to the row Delete button; 500/403/409 inline alerts; successful delete removes row, shows status message and focuses Add; self-delete API 409 and unknown id 404; created staff can sign in, then after Admin deletes them their `/api/auth/me` and `/api/admin/users` return 401, reloading `/admin` sends them to login just like a fresh login attempt; Coordinator DELETE API returns 403 and HENG Vibol is not deleted; 375 page has no horizontal overflow (table scrolls inside its card), delete dialog fits (343x287) with no overflow; no unexpected console errors on admin pages.
- Blockers / questions: none.
- Requests for backend: implement `DELETE /api/admin/users/:id` (Admin only; 200 empty body; delete account, revoke refresh tokens/sessions immediately; `409 {code: "cannot_delete_self"}` for own account; `404 {code: "user_not_found"}`; 401 signed out, 403 for students and Coordinators). Make sure `/api/auth/me`, login and other protected endpoints reject deleted staff (401). An email freed by delete can be reused on create (contract updated: unique across active accounts). Also implement the earlier T5.2 `GET/POST /api/admin/users` drafts below.

## 2026-12-18 09:12 | T5.2 fix: created staff logins work across tabs and reloads | done (not pushed)

- Branch: feat/T5.2-admin-users
- Problem reported by Saifudine: after creating a staff account, signing in with that email/password in a new private tab said "The email or password is not right" because mock staff accounts lived only in the page's MSW memory and reset on every page load/context.
- Done: added a dev-only shared mock staff store `frontend/src/app/dev/mock-staff/route.ts` (in-memory on the Next dev server, seeded from `frontend/src/mocks/staff.ts`, returns 404 in production or when mock mode is off). MSW `GET/POST /api/admin/users`, `POST /api/auth/login` and `GET /api/auth/me` now read/write that store, with passthrough handlers so MSW lets `/dev/mock-staff` reach the dev server. Created accounts now survive reloads and work in other tabs and private windows as long as the dev server is running; restarting the dev server resets to the 4 seed fixtures.
- Files touched: frontend/src/app/dev/mock-staff/route.ts, frontend/src/mocks/{staff.ts,handlers.ts}, docs/progress.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71), build ✓. Browser (headless Chrome, mock mode, two separate browser contexts): create a Coordinator in Admin, reload keeps the account, brand-new private context logs in with that email/password and lands signed in, sees own name and Coordinator role, has 8 nav items and is blocked from `/admin/users` with API 403; wrong password still shows invalid credentials; a second Admin context sees the created account. 11/11 checks passed, no unexpected console errors.
- Next step: backend implements the T5.2 draft endpoints, or continue with T5.4 frontend course forms.
- Blockers / questions: none.
- Requests for backend: unchanged from the T5.2 entry below.

## 2026-12-18 09:02 | T5.2 Admin users API and page (frontend) | done (not pushed)

- Branch: feat/T5.2-admin-users (from feat/password-visibility)
- Done: real `/admin/users` screen replacing the placeholder. Loads staff accounts from `GET /api/admin/users` into the shared DataTable (name, email, role badge, created date; search, sort, pagination, loading skeleton, empty state, `staff-accounts.csv` export with translated roles and dates). "Add staff account" button is disabled until the list loads and opens a new accessible `components/ui/dialog.tsx` (Radix Dialog) with full name, email, role (Coordinator/Admin) and initial password with the existing show/hide eye button; client validation via `createStaffSchema`, server 400 field errors, 409 `email_taken` shown inline on email, 403 and generic alerts; successful create closes the dialog, returns focus to the Add button, shows a status message and prepends the account to the table. Load error card with Try again; 403 response shows the permission card with Back to dashboard; Coordinator still cannot open the page or see the nav item. Added draft endpoints `GET/POST /api/admin/users` to `docs/api-contract.md` for backend review. Added `AdminUser`, `getStaffUsers` and `createStaffUser` in `lib/api/client.ts`; admin strings under `Admin.users` in `messages/en.json` (admin is English-only in Phase 1).
- Mocks: fake staff fixtures `admin@example.com` (SOK Malis), `coordinator@example.com` (MEAS Sokha), `vibol.heng@example.com` and `sreymom.ly@example.com`, all password `password123`; created accounts are stored in memory for the browser session and reset on reload. Mock login now looks up staff accounts so session name/role match the list and newly created accounts can log in within the same session; `student@example.com` returns 409 on create. `GET/POST /api/admin/users` return 401 without a session, 403 for Coordinators/students, and POST validates with `createStaffSchema`.
- Not done: real backend T5.2 endpoints (T5.2 stays unchecked in `PLAN.md` as BOTH with "frontend done, backend pending"); no edit/deactivate/delete staff account actions (task scope is list + create/assign role); no Khmer strings for admin (English-only in Phase 1).
- Next step: T5.3 Admin courses API (backend) or T5.4 Admin course and webinar forms (frontend); backend implements the T5.2 draft endpoints.
- Files touched: frontend/src/components/ui/dialog.tsx, frontend/src/features/admin/users/{schema.ts,schema.test.ts,UserFormDialog.tsx,UsersScreen.tsx}, frontend/src/app/admin/users/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71, 5 new for `createStaffSchema`), build ✓. Browser (headless Chrome, mock mode): guest redirect to login with `next`; Admin sees 4 staff accounts with role badges and dates, search/no-results/Export disabled, sort asc/desc/clear, CSV `staff-accounts.csv` with BOM/headers/4 rows; dialog opens with focus on name, empty/invalid validation errors, password show/hide toggle, 409 inline email error, successful create adds NEAK Bopha at top with status message and focus back on Add, Escape closes and resets the form, load error + Try again restores table, 403 shows permission card; Coordinator sees 8 nav items and no Users, `/admin/users` blocked, API GET/POST return 403; 375 table scrolls inside its card with no page overflow and dialog fits with no overflow; no console errors on admin pages (the only noise in the full run was the expected 409 mock response and the pre-existing login-page hydration warning; rechecked admin-only pages at 1280/375 with no console errors).
- Blockers / questions: none.
- Requests for backend: implement `GET /api/admin/users` (staff only, newest first, `{users: [{id, name, email, role, createdAt}]}`) and `POST /api/admin/users` (`{name, email, role, password}` -> 201 `{user}`; field error keys `nameRequired`, `nameTooLong`, `emailInvalid`, `roleInvalid`, `passwordTooShort`, `passwordTooLong`; `409 {code: "email_taken"}`). Enforce `admin` role server-side: 401 signed out, 403 for students and Coordinators on both endpoints. Also note the seeded staff fixtures use password `password123` and the new staff logins rely on backend returning `role` on `/api/auth/me`.

## 2026-12-18 08:44 | Show password toggle on auth forms (no task ID, requested by Saifudine) | done (not pushed)

- Branch: feat/password-visibility (from feat/T5.1-admin-shell)
- Done: eye toggle inside password inputs on login, sign-up (password and confirm password) and reset password. Fields start hidden, each toggle works independently, keeps the typed value, does not submit the form, and uses accessible "Show password" / "Hide password" labels (Khmer in km). Added reusable `PasswordField` and an `endAdornment` slot on `Field` in `features/auth/components/FormParts.tsx`; the button sits inside the input so the forgot-password link, labels and validation errors are unchanged.
- Files touched: frontend/src/features/auth/components/{AuthForms.tsx,FormParts.tsx}, frontend/src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (66), build ✓. Browser (headless Chrome, mock mode): login, register (both fields independent) and reset password toggle type password/text with value kept and labels switching; login still succeeds after toggling; km Khmer labels; 375 and 1280 no horizontal overflow. Console only had the pre-existing ScrollReveal hydration warning on auth pages (from the scroll-reveal script adding attributes to `AuthShell`'s aside before hydration), unrelated to this change.
- Next step: T5.2 Admin users API and page, or the next task chosen by Saifudine.
- Blockers / questions: none.

## 2026-12-18 08:35 | T5.1 Admin shell | done (not pushed)

- Branch: feat/T5.1-admin-shell (from main)
- Done: standalone English-only `/admin` root layout (own html/body with fonts, `NextIntlClientProvider`, `SessionProvider`, `noindex`) and `AdminShell` with a fixed dark sidebar on desktop and a Sheet drawer from below `lg`. Sidebar shows Dashboard, Registrations, Courses, Students, Trainers, Events, Inquiries, Reports and Users; Admins see all 9, Coordinators see 8 (Users hidden) and are blocked from `/admin/users` even by typing the URL; students see a staff-only card with account/home links; signed-out visitors go to `/en/login?next=%2Fadmin` via the proxy (the shell also shows a sign-in card if the session ends). Header shows the current section, user name/role and Log out; skip link, focus rings, mobile close button, active `aria-current`. Placeholder pages for all 9 sections (real screens come in T5.2–T5.11). Reusable `DataTable` (TanStack Table v9, `@tanstack/react-table@^9.3.1`, approved by Saifudine): column sort with `aria-sort`, global search, optional toolbar slot, pagination with page-size select, loading skeleton, empty and no-results states, and CSV export of all matching rows (not just the current page). `components/admin/csv.ts` escapes commas/quotes/newlines, guards spreadsheet formula cells, adds a UTF-8 BOM; `adminTable` in `components/admin/table.ts` holds the shared v9 features. Strings under `Admin` in `messages/en.json` only (admin is English-only in Phase 1). Mock login now gives `coordinator@example.com` the coordinator role (`admin@example.com` stays admin, other emails student; password `password123`).
- Tests: `features/admin/nav.test.ts` (5 tests: role visibility, staff check, active matching, path access) and `components/admin/csv.test.ts` (4 tests: escaping, formula guard, CRLF build).
- Not done: real admin screens and API wiring (T5.2–T5.11); role checks in the shell are client-side only (the proxy checks cookie presence, so backend admin endpoints must enforce roles); no Khmer strings for admin (English-only in Phase 1).
- Next step: T5.2 Admin users API and page (or the next P1.5 task chosen by Saifudine).
- Files touched: frontend/package.json, frontend/pnpm-lock.yaml, frontend/src/app/admin/** (removed .gitkeep), frontend/src/components/admin/{DataTable.tsx,table.ts,csv.ts,csv.test.ts}, frontend/src/features/admin/{nav.ts,nav.test.ts,components/AdminShell.tsx,components/AdminPlaceholder.tsx}, frontend/src/messages/en.json, frontend/src/mocks/handlers.ts, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (66, 9 new), build ✓. Browser (headless Chrome, mock mode): 47 checks at 1280 and 375 — guest redirect to staff login; student sees staff-only denial with no sidebar; Admin sees 9 sections and opens each; Coordinator sees 8, no Users link, `/admin/users` blocked with Back to dashboard; mobile drawer opens, lists 8 items, navigates and closes, no overflow at 375 or 1280; DataTable preview 23 fake rows: 10 per page, search across columns, empty search state with Export disabled, ascending/descending/cleared sort with `aria-sort`, page 2 range, 25 per page, CSV download named `registrations.csv` with BOM, header plus only the 11 filtered rows; no console errors beyond expected mock 401s. Temporary `/dev/admin-table` preview removed after the check.
- Blockers / questions: none.
- Requests for backend: admin endpoints (starting with `/api/admin/users` in T5.2) must enforce Admin/Coordinator roles server-side: 401 signed out, 403 for students and for Coordinators on Users/admin-only actions; keep the T5.1 role names `coordinator` and `admin`.

## 2026-12-17 21:15 | P1.4 frontend (T4.1 draft, T4.4, T4.6, T4.8, T4.9) | pushed to main

- Branch: main (fast-forwarded from feat/T4.1-contract-v1)
- Done: all P1.4 frontend work is on main. The entries below that say "not pushed" are now on main.
- Not done: backend tasks T4.1 approval, T4.2, T4.3b BE, T4.5, T4.7, T4.9 BE, and T4.10 integration.
- Checks: lint ✓, typecheck ✓, tests ✓ (57)
- Next step: backend reviews `docs/api-contract.md` draft; frontend can start P1.5 FE tasks.

## 2026-12-17 21:05 | T4.1 Contract v1 (frontend draft) | in progress (not pushed)

- Branch: feat/T4.1-contract-v1 (from feat/T4.9-link-enrollments)
- Done: filled `docs/api-contract.md` with the Phase 1 auth, account and enrollment endpoints as **draft** proposals for backend review: `POST /api/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /api/auth/me`, `/auth/verify-email`, `/auth/verify-email/resend`, `/auth/forgot-password`, `/auth/reset-password`, `GET /api/auth/google` (including the `next`/`error=google` redirect rules), `POST /api/enrollments`, `GET/PATCH /api/me/profile`, `GET /api/me/enrollments`, `POST /api/me/link-enrollments/request` and `POST /api/me/link-enrollments/confirm`. Documented conventions: error shapes, field-error keys, session cookie names/attributes (`aa_access`, `aa_refresh`, `Path=/`), D5/D6 rules, 5-digit `STU-` IDs and 6-digit `ENR-` references. Endpoint shapes match the MSW mocks and frontend client types added in T4.3/T4.4/T4.6/T4.8/T4.9.
- Not done: backend review, edits and approval; statuses stay `draft` until both agree (frontend uses mocks until `ready`). Public catalog/inquiry/admin endpoints are outside T4.1 and not added.
- Files touched: docs/api-contract.md, PLAN.md
- Checks: docs only; no frontend code changed since the T4.9 checks (lint ✓, typecheck ✓, tests ✓ 57, build ✓).
- Next step: backend review of the draft contract; then T4.2/T4.5/T4.7 APIs and T4.10 end-to-end integration.
- Blockers / questions: backend sign-off on endpoints, cookie names (`aa_access`/`aa_refresh`, Path=/) and response shapes, especially `GET/PATCH /api/me/profile` and the link-enrollment OTP error codes.
- Requests for backend: review `docs/api-contract.md` and mark each endpoint `agreed`/`ready` when implemented; tell frontend any shape changes so client types and mocks can follow.

## 2026-12-17 20:45 | T4.9 Link guest enrollments (frontend) | done (not pushed)

- Branch: feat/T4.9-link-enrollments (from feat/T4.8-account-pages)
- Done: `/account/link-enrollment` inside the account shell (both locales). Signed-in student starts with a "Get a 6-digit code" card showing their account email; Send code calls `POST /api/me/link-enrollments/request`, then shows the "Check your email" step with the destination email, 10-minute expiry and a focused 6-digit code field (`inputMode=numeric`, `autoComplete=one-time-code`, non-digits stripped, max 6). Submitting validates exactly 6 digits, calls `POST /api/me/link-enrollments/confirm`; success shows "Enrollments linked" with the count (including a zero-linked message), focuses the heading and links to My enrollments / Back to account. Errors: field error for malformed code, alerts for `otp_invalid`, `otp_expired`, `too_many_attempts`, `too_many_requests` and generic failure; resend clears the code and shows a status message; request/intro errors for rate limit and generic failure; email-help link to Contact. Session loading skeleton and signed-out card. Strings under `Account.link` in en and km (draft). Page metadata.
- Schema/tests: `otpSchema` added to `features/account/schema.ts` with 2 tests (exact 6 digits, rejects short/long/non-numeric).
- Mocks: `POST /api/me/link-enrollments/request` requires session, returns `{sentTo, expiresInSeconds: 600}`; rate@example.com -> 429 `too_many_requests`; linkfail@example.com -> 500. `POST /api/me/link-enrollments/confirm` validates with `otpSchema`, requires session; code `123456` -> `{linked: 2}` (0 for empty@example.com), `111111` -> 400 `otp_expired`, `999999` -> 429 `too_many_attempts`, other codes -> 400 `otp_invalid`; linkfail@example.com -> 500.
- Not done: real backend T4.9 endpoints and OTP email (T5.9 template); T4.10 integration against real API; no code auto-submit on the 6th digit (user submits); no UI to choose which email to link (uses account email, per D6).
- Files touched: frontend/src/features/account/components/LinkEnrollmentFlow.tsx, frontend/src/features/account/schema.ts, frontend/src/features/account/schema.test.ts, frontend/src/app/[locale]/(account)/account/link-enrollment/page.tsx (removed .gitkeep), frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (57, 2 new), build ✓. Browser (headless Chrome, mock build): signed-out link page redirects to login with `next`; seeded student sees account email and active tab; Send code moves to code step, focuses the input and shows 10-minute expiry; empty submit shows the 6-digit error; non-digits are stripped (`12ab34` -> `1234`); `000000`, `111111` and `999999` show invalid, expired and too-many-tries alerts; resend clears the input and shows "A new code is on its way."; `123456` shows "We linked 2 past enrollments to your account." with focus on the heading and both links; `empty@example.com` shows zero-linked copy; `rate@example.com` shows the rate-limit alert; `linkfail@example.com` shows the generic error; 375 and 1280 no horizontal overflow; km page renders Khmer. Console/network only expected mock 401/400/429/500 responses.
- Next step: T4.10 integration once auth (T4.2), enrollment (T4.5) and profile (T4.7) APIs are merged; backend to review the T4.1 draft contract.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `POST /api/me/link-enrollments/request` (session required) -> 200 `{sentTo, expiresInSeconds: 600}`, emails a 6-digit OTP to the account email (D6: 10-minute expiry, one use); 429 `{code: "too_many_requests"}`; 401. `POST /api/me/link-enrollments/confirm {code}` (session required) -> 200 `{linked: number}`, links every past guest enrollment whose verified email matches the account email and keeps the same `STU-` ID; 400 `{errors: {code: "codeInvalid"}}`; 400 `{code: "otp_invalid" | "otp_expired"}`; 429 `{code: "too_many_attempts" | "too_many_requests"}` (5 tries); 401. Link flow should be available to verified student accounts only; if no guest enrollments match, return `{linked: 0}` (200).

## 2026-12-17 20:15 | T4.8 Student account pages | done (not pushed)

- Branch: feat/T4.8-account-pages (from feat/T4.6-enrollment-form)
- Done: `/account` and `/account/enrollments` (both locales) inside a shared account layout: cream hero with breadcrumbs, "Student account" eyebrow, title, lead and a tab pill row (Profile, My enrollments, Link past enrollments); same active-tab styling as the auth switch. `/account` loads `GET /api/me/profile` after the session resolves and edits name (required, max 100), phone (required, `012-000-000` style), organization and position (optional, max 120); email and student ID are read-only in the side card; dirty indicator, disabled save until changed, saving state, field errors (client and server 400 `{errors}`), saved status message, saved changes reflected in the sidebar, save-error alert, load-error with retry, loading skeleton and signed-out card. Side card shows initials, name, email, student ID, email-change hint and a card linking to the T4.9 link-enrollments flow. `/account/enrollments` loads `GET /api/me/enrollments`: count pill, cards with category icon/tag, status chip (confirmed, pending, cancelled), title (links to course page), code, fee, reference, schedule (single day or date range + ICT time), venue, status, enrolled date and View course link; empty state with Browse courses and link-enrollments prompt; loading skeleton, error with retry and signed-out card. Strings under `Account` in en and km (draft). Metadata on both pages.
- Schema: `features/account/schema.ts` `profileInputSchema` (4 tests) shared by the form and mock PATCH.
- Mocks: `GET /api/me/profile` now includes `studentId` and follows per-page saved edits; `PATCH /api/me/profile` validates with `profileInputSchema`, needs the session cookies, returns the updated `{profile}`; `GET /api/me/enrollments` returns 4 fake enrollments (AI/HR/LAW/TAX, all three statuses). `profilefail@example.com` returns 500 on profile load/save and enrollments; `empty@example.com` returns an empty enrollments list. Also aligned the T4.6 `POST /api/enrollments` mock student ID to the 5-digit rule (`STU-2026-00042`).
- Not done: real T4.7 profile/enrollments API (static mock only); link-enrollments page (T4.9, tab and card already point there); no avatar upload or email/password change on the profile page (email change is a hint to contact the Academy); admin users can open `/account` but it is the student profile view.
- Files touched: frontend/src/features/account/**, frontend/src/app/[locale]/(account)/layout.tsx, .../account/page.tsx, .../account/enrollments/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (55, 4 new profile schema tests), build ✓. Browser (headless Chrome, mock build): signed-out `/en/account` and `/km/account/enrollments` redirect to login with `next`; signed-in profile loads SOK Malis / student@example.com / STU-2026-00042 / Example Co., Ltd / Operations Manager, save disabled until dirty; empty name and short phone show field errors; editing and saving shows "Your profile is saved." and updates the sidebar; enrollments shows count 4, all statuses, references, course links and fees; `empty@example.com` shows the empty state with Browse courses; `profilefail@example.com` shows load errors with Try again; header account menu works; 375 and 1280 have no horizontal overflow; km pages render Khmer headings. Console/network only expected mock 401/500 responses.
- Next step: T4.9 link guest enrollments flow, then draft T4.1 contract endpoints.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `PATCH /api/me/profile {name, phone, organization, position}` (session required) -> 200 `{profile: {studentId, name, email, phone, organization, position}}`; 400 `{errors: {field: key}}` with keys `nameRequired`, `nameTooLong`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; 401 when signed out. Email and studentId are never changed by this endpoint. `GET /api/me/enrollments` (session required) -> 200 `{enrollments: [{reference, courseCode, courseTitle, category, mode, startsAt, endsAt, venue, fee, status, enrolledAt}]}` where `status` is `confirmed | pending | cancelled`; 401 when signed out. `GET /api/me/profile` returns the same profile shape including `studentId`.

## 2026-12-17 19:10 | T4.6 Enrollment form and confirmation | done (not pushed)

- Branch: feat/T4.6-enrollment-form (from feat/T4.4-session)
- Done: `/enroll` (both locales) with `?course=<code>`; course/batch dropdown over open, few and waitlist batches sorted by start date; form with name, email, phone, organization and position (required course, name, email, phone; optional organization and position); right-hand course summary updates with the selected batch (code, format, category, dates, venue, language, trainer, fee, seats, certificate) using the existing course components. Signed-in students see their profile from `GET /api/me/profile` prefilled and editable, with a note; guests see a "Log in to use your saved profile" link that returns to the same locale and batch after login. Schema in `features/enrollment/schema.ts` with keys under `Enroll.errors`; field errors, 400 server field errors, and 409/404 batch states (`already_enrolled`, `course_full`, `registration_closed`, `course_not_found`) with generic alert fallback; 429 and network failures get the generic alert. Success replaces the form with a confirmation panel: focused heading, enrollment reference, student ID, course code/title/category, dates, venue, fee and numbered next steps (webinar link for `online_live`; account link for guests; My enrollments note for students). Closed batch query shows ClosedNotice with links to the course and catalog; unknown or missing batch shows the form with empty summary; loading skeleton while session/profile load. Strings under `Enroll` in en and km.
- Mocks: `POST /api/enrollments` validates with `enrollmentSchema`, returns 201 `{reference: "ENR-2026-000123", studentId: "STU-2026-000042"}`; 409 for course `closed`, `duplicate@example.com` (already_enrolled), `full@example.com` (course_full); 404 for unknown batch; 500 for `@fail.example.com`. `GET /api/me/profile` needs the session cookies and returns fake profile `SOK Malis`.
- Not done: backend T4.5 enrollment API and T4.7 profile API (mock/static data only); account pages (T4.8); confirmation is an inline view on `/enroll` (reload returns to the form; reference is also emailed by the API in T4.5); no waitlist signup flow; no payment (Phase 1).
- Files touched: frontend/src/features/enrollment/**, frontend/src/app/[locale]/(public)/enroll/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (51, 7 new: schema validation, enrollable batches, link helpers), build ✓. Browser (headless Chrome, mock build): 1280 guest with `?course=AI2604-101` prefilled course and summary; empty submit shows 3 field errors; submit shows reference, student ID, course, dates and next steps with focus on heading; duplicate and full emails show 409 alerts; closed `BUS2702-101` shows closed notice with no form; empty `/enroll` allows choosing a batch, summary updates and login `next` keeps locale and course; signed-in student gets profile prefilled (SOK Malis, student@example.com, 012-000-042, Example Co., Ltd, Operations Manager) and the signed-in note; km page renders Khmer title; 375 and 1280 no horizontal overflow; no console errors (mock 401/409 network log lines expected).
- Next step: T4.8 account pages against `GET /api/me/profile` and `GET /api/me/enrollments`, or hand T4.1/T4.5/T4.7 requests to backend.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `POST /api/enrollments {courseCode, name, email, phone, organization, position, locale}` with optional session cookie (signed-in student's identity comes from the session, never the body email) -> 201 `{reference: "ENR-YYYY-NNNNNN", studentId: "STU-YYYY-NNNNNN"}`; checks published, deadline, capacity and duplicate; creates or matches Student by verified email (D5, `STU-` at first enrollment); sends confirmation email; stores `paymentStatus: "not_required"`. Errors: 400 `{errors: {field: key}}` with the keys in `features/enrollment/schema.ts` (`courseRequired`, `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`); 404 `{code: "course_not_found"}`; 409 `{code: "already_enrolled" | "course_full" | "registration_closed"}`; 401 never blocks guests. `GET /api/me/profile` (session required) -> 200 `{profile: {name, email, phone, organization, position}}` or 401; for a student with no saved profile yet return empty strings (the form falls back to the session name/email, and a 404 is also tolerated).

## 2026-12-17 18:30 | Scroll reveal on every page (no task ID, requested by Saifudine) | done (not pushed)

- Branch: feat/T4.4-session (separate commits)
- Done: `components/site/ScrollReveal.tsx` (mounted once in the locale layout) and CSS in `globals.css`, copying the motion of the firm's live site (its own IntersectionObserver reveal, read from the rendered page): blocks below the fold fade in over 0.7 s and slide 28 px up, or 40 px from the left/right in two-column rows (20 px under 600 px), easing cubic-bezier(.2,.7,.2,1), 90 ms stagger across rows of three or more; once per block; shown at once on keyboard focus; off with reduced motion. Blocks are found automatically (items of `.grid` / `.flex-wrap` rows at least 80 px tall, else whole sections), so no page needed editing; content that streams in later is picked up by a MutationObserver. Nothing is hidden without JavaScript or on the first screen. `#main-content` clips horizontal overflow.
- Also: main nav items grow a soft pill on hover (0.3 s, off with reduced motion).
- Checks: lint ✓, typecheck ✓, tests ✓, build ✓. Browser 1280 and 375: Home, Courses, a course page, About (km), Contact, an event page, Membership: nothing hidden on the first screen, all revealed after scrolling, no leftover attributes, no horizontal overflow, no console errors.
- Not done: the live site's page-enter animation and image zoom on card hover.

## 2026-12-17 17:30 | T4.4 Session handling | done (not pushed)

- Branch: feat/T4.4-session (from main)
- Done: `lib/auth/session.tsx` (`SessionProvider` in the locale layout, `useSession()` with loading / signed-in / signed-out from `GET /api/auth/me`, `logout()` then a full load of home). `apiFetch` refreshes once on a 401 (one shared `POST /api/auth/refresh` for parallel calls; never for login, register and the other auth-flow calls) and retries; if it still gets a 401 on `/account` or `/admin`, it sends the user to login with `?next=`. `proxy.ts` redirects `/account` (both locales) and `/admin` to `/<locale>/login?next=...` when neither session cookie is present; it now also runs for `/admin` (passes it through without locale handling). Header: Login button becomes an account menu (initials, name, "My account"; items My account, My enrollments, Admin portal for non-students, Log out; Radix dropdown from shadcn, no new package); a blank of the same width while the session loads. Mobile menu: My account and Log out. Strings under `Nav` (en, km draft). Tokens never reach JavaScript in the real app; the API sets and reads them.
- Mocks: login sets the cookies, `me`, `refresh` and `logout` follow them; access lasts 60 s in mock mode so the refresh path runs; admin@example.com gets the admin role. Mock cookies are readable by JavaScript (MSW cannot mock httpOnly cookies); the real ones must be httpOnly.
- Not done: `/account` pages (T4.8; signed-in users get the 404 page there for now). Admin pages must still check the role (a student passes the proxy; only cookie presence is checked there). No Admin portal link in the mobile menu.
- Files touched: frontend/src/lib/auth/{routes.ts,session.tsx}, src/lib/api/{client.ts,client.test.ts}, src/proxy.ts, src/components/site/{AccountMenu,MobileNav,SiteHeader}.tsx, src/components/ui/dropdown-menu.tsx (shadcn), src/app/[locale]/layout.tsx, src/mocks/handlers.ts, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (44, 6 new: refresh once, give up, shared refresh, no refresh on login, protected paths, login URL), build ✓. Browser (headless Chrome, mock build): signed out, `/km/account` goes to `/km/login?next=%2Fkm%2Faccount` and `/admin` to `/en/login?next=%2Fadmin`; login lands on `next` with the account menu in the header; after the access cookie expires a reload calls me, refresh, me and stays signed in; menu shows My account, My enrollments, Log out; Log out returns to `/en` with the Login button; 375 km mobile menu shows My account and Log out, no overflow; no console errors.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): cookies `aa_access` (15 min) and `aa_refresh`, both httpOnly, Secure, SameSite=Lax and **Path=/** (the proxy checks that one of them exists before showing `/account` and `/admin`; a refresh cookie scoped to `/api/auth` would log people out of those pages every 15 minutes). `GET /api/auth/me` -> 200 `{user: {id, name, email, role}}` or 401; `POST /api/auth/refresh` -> 200 with new cookies (rotating) or 401; `POST /api/auth/logout` -> clears both cookies and revokes the refresh token. Any protected endpoint returns 401 when the access token has expired, so the frontend can refresh.

## 2026-12-17 16:30 | T4.3 Auth pages | done (on main)

- Branch: feat/T4.3-auth-pages (from main)
- Done: `/login` and `/register` from the prototype's Auth screen (card with a Log in / Create account switch, dark "With an account" panel, "Browse courses" guest card); `/verify-email`, `/forgot-password` and `/reset-password` in the same card without the panel. Sign-up asks only for full name, email, password, confirm password and the "link my guest registrations" box (Saifudine dropped phone, organization and position). Login has "Keep me logged in" and "Forgot password?"; after login it goes to `?next=` (same-site paths only, `safeNext`) or home, with a full page load so the header sees the cookie. No account enumeration: register, resend and forgot always show the same "check your email" text; a bad login says "email or password is not right". Separate messages for unverified email (403, with a link to resend) and too many tries (429). Verify email runs once per token (guarded against the dev double effect). Strings in `Auth` (en, km draft). MSW mocks for all six endpoints (test accounts in the comment at the top of `mocks/handlers.ts`).
- Also, as Saifudine asked: the main nav has no grey pill any more (same white as the header); hover is a faint tint.
- Phase 1 changes to the prototype: no sample student ID box in the side panel (Saifudine); side panel benefits no longer promise payments, certificates or member prices; no "Academy staff? Sign in to the admin panel" link (admin login comes with T5); no "By creating an account you agree to the Terms and Privacy Policy" line (no such pages yet).
- Not done: session handling, protected routes and the header showing the signed-in user (T4.4). No show-password toggle.
- Files touched: frontend/src/features/auth/**, src/app/[locale]/(auth)/*/page.tsx, src/lib/api/client.ts, src/mocks/handlers.ts, src/messages/{en,km}.json, src/components/site/MainNav.tsx, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (38, 6 new), build ✓. Browser (headless Chrome, mock build): 1280 en login/register match the prototype; 375 km register and forgot, 375 en reset: no overflow, one h1; every flow above checked against the mocks, no console errors.
- Blockers / questions: Academy approval of the Khmer wording; Terms and Privacy pages if sign-up should link to them.
- Added later, as Saifudine asked: "Continue with Google" button with an "or use your email" divider on login and register; `/login?error=google` shows an error. Not mocked (MSW cannot catch page navigations), so the button 404s until the backend route exists. New task T4.3b in PLAN.
- Requests for backend (for T4.1 contract): `GET /api/auth/google?locale=&next=` -> redirect to Google; callback creates or finds the account by verified Google email, sets the session cookies and redirects to `next` (same-site paths only) or `/<locale>`; on failure or cancel redirects to `/<locale>/login?error=google`. `POST /api/auth/register {name, email, password, linkGuestEnrollments, locale}` -> 202 for new and existing emails alike (email the existing owner instead); `POST /api/auth/login {email, password, remember}` -> 200 `{user: {id, name, email, role}}` + cookies, 401 `invalid_credentials`, 403 `email_not_verified`, 429 `too_many_attempts`; `POST /api/auth/verify-email {token}` -> 200 or 400 `token_invalid`; `POST /api/auth/verify-email/resend {email, locale}` -> 202 always; `POST /api/auth/forgot-password {email, locale}` -> 202 always; `POST /api/auth/reset-password {token, password}` -> 200 or 400 `token_invalid`. Field errors as 400 `{errors: {field: key}}` with the keys in `features/auth/schema.ts`. Link lifetimes shown to users: verify 24 hours, reset 1 hour, one use each. `remember` sets the refresh-cookie lifetime; `linkGuestEnrollments` starts the T4.9 OTP flow after verification.

## 2026-12-17 15:15 | Session end (T3.5 to T3.7) | done (on main)

- Branch: main (T3.5, T3.5b, T3.6, T3.7 all pushed; feature branches can be deleted)
- Done this session: course and webinar detail pages, detail extras, header search (icon that opens a box), nav beside the logo, "Login" label, SEO basics.
- Not done: T3.5c outline PDFs (waiting for files); T3.8 waits for the backend merge.
- Next step: T4.3 Auth pages (login, register, verify email, forgot and reset password) on MSW mocks; the header Login button and course Register buttons already point to /login and /enroll.
- Checks: lint ✓, typecheck ✓, tests ✓ (32), build ✓
- Blockers / questions: set `NEXT_PUBLIC_SITE_URL` per environment; Academy approval for course FAQ answers and Khmer wording; trainer and event detail pages still show the dev "params outside Suspense" warning (fix: `export const instant = false`, as on the course page).
- Requests for backend: see the T3.5 and T3.5b entries (course detail fields).

## 2026-12-17 15:00 | T3.6 Search as an icon, nav beside the logo | done (on main)

- Branch: feat/T3.7-seo
- Done, as Saifudine asked: header search is an icon at every width; clicking it opens a search box over the header row (focus goes into the box; Escape, the close button or clicking away with nothing typed closes it and focus returns to the icon). The box was removed from the mobile menu. The main nav now sits beside the logo instead of in the middle (site header and dev member header).
- Checks: lint ✓, typecheck ✓, tests ✓ (32), prettier ✓. Browser 1280 en and 375 km: opens with focus in the box, Escape closes and refocuses the icon, "HR" lands on `/courses?q=HR`; 1024 km and 1280 en header: no overflow, logo on one line.

## 2026-12-17 14:30 | T3.6 Search (header box) and Login label | done (on main)

- Branch: feat/T3.7-seo (on top of T3.7)
- Done, as Saifudine asked: the header search is now an always-visible box styled like the catalog search (icon, pill, placeholder "Search courses or codes"), not an icon with a sheet. Box shows from 1280 px; from 1024 to 1279 px there is no room beside the full nav without wrapping the logo, so a search icon links to the catalog search box (`/courses#catalog-q`); below 1024 px the box is at the top of the mobile menu. Same in the dev member header. Header button now says "Login" (km "ចូល") instead of "Login / Register".
- Checks: lint ✓, typecheck ✓, tests ✓ (32), prettier ✓. Browser: 1024 en and km, 1280 en, 375 km menu: no overflow, logo on one line; submitting "LAW" at 1280 km lands on `/km/courses?q=LAW` with the query in the catalog box.

## 2026-12-17 14:00 | T3.7 SEO basics | done (on main)

- Branch: feat/T3.7-seo (stacked: feat/T3.5b-course-detail-extras -> feat/T3.6-search -> feat/T3.7-seo)
- Done: `lib/seo.ts` with `siteUrl` (from `NEXT_PUBLIC_SITE_URL`, already in `.env.example`) and `pageMetadata(title, description)`, used by every public page and the layout: title, description, Open Graph (site name, locale en_US / km_KH, type, image) and Twitter card. `metadataBase` in the layout. Default share image `app/[locale]/opengraph-image.tsx` (1200x630, English only). `app/sitemap.ts`: 34 public paths x 2 locales with hreflang alternates (static pages, every course, trainer and event). `app/robots.ts`: allows the site, blocks /admin, /dev and the account, auth and enroll pages, points to the sitemap. Course pages were already server-rendered and prerendered (T3.5). `vitest.config.ts` added only for the `@/` alias, so tests can import app code.
- Not done: no per-page canonical or hreflang `<link>` tags (the sitemap carries the alternates); share image uses the built-in font (no Khmer, no bold), and one image for all pages; no JSON-LD.
- Files touched: frontend/src/lib/seo.ts, src/app/{sitemap.ts,robots.ts,sitemap.test.ts}, src/app/[locale]/{layout.tsx,page.tsx,opengraph-image.tsx}, the 10 public page files (metadata line only), vitest.config.ts, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (32, 2 new), build ✓ (robots.txt and sitemap.xml static), prettier ✓. Dev server: robots.txt and sitemap.xml (68 URLs) correct; og/twitter title, description, locale and image on Home, a km course and a trainer page; image returns a PNG.
- Blockers / questions: staging and production must set `NEXT_PUBLIC_SITE_URL` to the real domain, or the sitemap and share links point at localhost.
- Requests for backend: none.

## 2026-12-17 13:30 | T3.6 Search | done (on main)

- Branch: feat/T3.6-search (from feat/T3.5b-course-detail-extras)
- Done: `components/site/HeaderSearch.tsx`: search icon in the site header (and the dev member header) opens a top sheet with a search box; a plain GET form to the localized `/courses`, so results use the catalog's existing `?q=` search. Catalog search box was already there (T3.4). Strings under `Nav` (en, km).
- Checks: lint ✓, typecheck ✓, tests ✓ (30). Browser 1280 en and 375 km: sheet opens with focus in the box, "KEO Dara" lands on `/courses?q=KEO+Dara` with 4 results, no overflow, no console errors.
- Not done: no suggestions while typing (not in PLAN).

## 2026-12-17 13:00 | T3.5b Course detail extras | done (on main)

- Branch: feat/T3.5b-course-detail-extras (from main)
- Done: webinar hero has Add to Google Calendar, Add to Outlook (new tab) and Download .ics (data URL, no route) built by `calendarLinks()` in `features/catalog/detail.ts` (UTC times, escaped text; tested). Course pages: FAQ accordion (laptop, switching batch, certificate; the certificate answer follows the course) next to "Who should attend", and a category-coloured poster stand-in beside "What you will learn" (decorative, hidden below 768 px). All `CourseDetail` strings translated to Khmer (draft). `export const instant = false` on `/courses/[code]` removes the dev "params outside Suspense" warning and keeps the real 404 for unknown codes (Suspense would stream a 200 first); pages stay prerendered.
- Not done: course outline and administrative PDFs need the files (T3.5c). Register and login links still 404 until T4.6 and T4.3. The trainer and event detail pages still show the dev warning; the same one-line fix works there.
- Files touched: frontend/src/app/[locale]/(public)/courses/[code]/page.tsx, src/features/catalog/{detail.ts,detail.test.ts,components/CourseDetail.tsx}, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (30, 2 new), build ✓, prettier ✓. Browser (headless Chrome): 1280 en course, 1280 km webinar, 375 km course: no overflow, one h1, no console errors; unknown code 404.
- Blockers / questions: the Academy must approve the FAQ answers (bringing a laptop, switching batch) and the Khmer wording before launch.
- Requests for backend: course detail could add `faq: [{q, a}]` per course if answers differ by course, and `posterUrl`, `outlineUrl`, `adminDetailsUrl`.

## 2026-12-17 12:00 | T3.5 Course and webinar detail | done (on main)

- Branch: feat/T3.5-course-detail (from main)
- Done: `/courses/[code]` from the prototype's CourseDetail and WebinarDetail screens. Courses: cream hero with chips, title, code, summary, facts (dates, time, duration, venue, language, register by), batch picker (other batches link to their own pages), fee, Register as guest / Join the waitlist / closed note, login link; what you will learn, trainer card, certificate card, all batches table, who should attend. Webinars (`online_live`, D3): dark hero with date block, time, platform, language, certificate, register card with notes; agenda, speaker, who should attend, before the webinar, more live webinars. Unknown codes return 404. All courses prerendered per locale.
- Data: `deadline` added to every fake course (start minus 3 days, 17:00). Objectives and agendas for a few courses in `features/catalog/detail.ts`; other courses hide those sections. Batches are courses with the same category, level-part and title.
- Phase 1 changes to the prototype: no discount rows (out of scope), certificate card has no QR sample (QR verification is a later phase), no inline webinar form (Register goes to the enrollment form like courses).
- Not done: Register links to `/enroll?course=<code>` and login to `/login`; both pages come in T4.3 and T4.6 and 404 until then. New `CourseDetail` strings are English in km.json too (need a Khmer translation). Calendar links, PDF downloads, FAQ and poster moved to T3.5b in PLAN.
- Files touched: frontend/src/app/[locale]/(public)/courses/[code]/page.tsx, src/features/catalog/{data.ts,detail.ts,detail.test.ts,components/CourseDetail.tsx}, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (28, 4 new), build ✓, prettier ✓. Browser (headless Chrome): 1280 en course and webinar match the prototype layout; 375 km course and webinar, and a closed course: no overflow, one h1, no console errors except the dev warning below.
- Blockers / questions: dev mode warns that `params` is read outside `<Suspense>` ("instant-shell-url-data") on this page and on the existing trainer and event detail pages. Build is fine; worth one fix for all three later.
- Requests for backend: `GET /api/courses/:code` -> course fields from the catalog request plus `deadline`, `objectives: [{title, text}]`, `agenda: [{time, title, text}]` (webinars), `audiences`, trainer `{id, name, role, expertise}`, and `batches` (other offerings of the same course: code, startsAt, endsAt, durationLabel, deadline, status, seatsLeft).

## 2026-12-17 11:00 | Footer redesign (no task ID, requested by Saifudine) | done (on main)

- Branch: feat/footer-spacing, pushed to main on 2026-12-17.
- Done: `components/site/SiteFooter.tsx` is one evenly spaced row on desktop (logo | address, phone, email | Contact us + social icons) and a thin copyright bar; 373 px to 173 px tall at 1280. Phones stack left-aligned (360 px in km at 375). Removed the repeated "Ann & Associates Academy" heading and the visible "Follow us" label (kept as the icon list's aria-label).
- Checks: lint ✓, typecheck ✓; build not re-run. Browser 1280 en, 375 km, no overflow.
- Next step: T3.5 Course and webinar detail (PDF pages 23 to 25; prototype `project/CourseDetail.dc.html` and `project/WebinarDetail.dc.html`; catalog Register buttons already link to `/courses/<code>`).
- Working rules now (see memory): frontend only, no backend or database work; build on fake data in `features/<x>/data.ts`; plain English commit messages; tasks pushed straight to main after asking.

## 2026-12-17 10:30 | T3.4 Catalog page | done (not pushed)

- Branch: feat/T3.4-catalog (from main)
- Done: `/courses` from the prototype's Catalog screen and PDF pages 20 to 22: hero with search box and format pills, department chips with counts, filter sidebar (date range, level, duration, fee, trainer, language, audience, availability incl. certificate), toolbar (count, sort, grid/list), course cards, list view, pagination (9 per page), empty state, Suspense skeleton, `error.tsx`. Filters are a plain GET form (works without JS); on mobile it opens in a Sheet. All state in the URL: `q, category, format, level, duration, from, to, minFee, maxFee, trainer, lang, audience, avail, sort, view, page`; invalid values ignored, page clamped. 19 fake courses in `features/catalog/data.ts` (fake trainers, example venues), English only; UI strings under `Catalog` (km draft).
- Not done: Register / Join waitlist go to `/courses/<code>` (detail is T3.5). Real data waits for the backend merge (T3.8). `waitlist` filter also matches closed courses.
- Next step: T3.5 Course and webinar detail (PDF pages 23 to 25, prototype CourseDetail and WebinarDetail).
- Files touched: frontend/src/app/[locale]/(public)/courses/{page,error}.tsx, src/features/catalog/**, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (24, 14 new for the query parser/filters), build ✓. Browser: 1280 en matches the prototype; 375 km empty state, no overflow, filter sheet opens with focus inside; filters by category, format, trainer and search give the right counts; no console errors.
- Blockers / questions: none.
- Requests for backend: `GET /api/courses` should accept the same query params and return items with code, title, category, level (LPP), deliveryMode, startsAt/endsAt (+07:00), venue, trainer {id, name}, language, audiences, feeUsd, seatsLeft, status (open, few, waitlist, closed), certificate, plus total count and per-category counts for the chips.

## 2026-12-17 09:20 | T2.9b Member home prototype | done (awaiting review)

- Branch: feat/T2.9b-member-home (based on feat/T2.9-membership)
- Done: "Home (member)" screen added to the design prototype (`project/MemberHome.dc.html`, version 1797471589-83a8; SiteHeader got an optional `member-name` prop, guest screens unchanged; canvas sticky "Member view (Phase 2 design reference)"). Dev-only page `/dev/member-home` built from it: member header chip, hero with greeting and membership status card, member prices on the featured course, "My enrollments" strip, "Next courses at your member price"; the other Home sections are reused unchanged. Fake member SOK Malis, STU-2026-00042, ENR-2026-000123/000131. English only (`MemberHome` messages). Returns 404 in production.
- Member header has the shared mobile menu: `MobileNav` takes an optional `account` node that replaces Login (guest header unchanged).
- `i18n/request.ts`: routes with no locale segment (`/dev/*`) now fall back to the default locale instead of 404; invalid locales still 404.
- Not done: FAQ cost answer not changed for members; "My account" and "Manage membership" link to `#account`. Prices other than AI2604-101 are made up.
- Next step: push the stacked branches (T0.3 to T2.9b) and open PRs, or T2.10.
- Files touched: frontend/src/app/dev/member-home/page.tsx, src/features/member-home/**, src/i18n/request.ts, src/messages/en.json, PLAN.md (T2.9b added)
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓. Browser (dev server): 1280 and 375, no overflow, one h1, no console errors; /en, /km/membership 200.
- Blockers / questions: none.
- Requests for backend: none (Phase 2 will need member status, member prices and the member's enrollments).

## 2026-12-17 08:45 | T2.9 Membership info page | done (awaiting review)

- Branch: feat/T2.9-membership (based on feat/T2.8-contact)
- Done: `/membership` from the prototype's Membership screen (`project/Membership.dc.html` in the "A&A Training section replica" artifact; the PDF has no membership page). Sections in `features/membership/components/MembershipSections.tsx`: hero with plan card, how it works (3 steps), pricing example plus "discounts don't stack", manage your plan (renewal, cancel, expired, terms), then the shared `NextStep`. Strings under `Membership` in en and km (km is a draft).
- Phase 1 changes to the prototype (PLAN T2.9: benefits and terms only, no purchase): the price `$[PRICE]` shows "Coming soon" with a note; "Become a member" and "Join for $X / month" became "Ask about membership" links to `/contact#inquiry`, and the card ends with a "sign-up opens soon" label instead of a button; the terms placeholder now says the full terms will be published before membership opens.
- Not done: no loading or error file (static page, no data). Home's membership call to action (PLAN T2.4) is still not there; the prototype's Home has none.
- Next step: push the stacked branches (T0.3 to T2.9) and open PRs, or T2.10.
- Files touched: frontend/src/features/membership/components/MembershipSections.tsx, src/app/[locale]/(public)/membership/page.tsx, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓ (/en and /km/membership static). Browser: 1280 en and 375 km, no horizontal overflow, one h1, links keep the locale, no console errors.
- Blockers / questions: Academy management must approve the 10% member discount, the "discounts don't stack" rule, the renewal and cancel wording and the real terms before launch. The example course (AI2604-101, $40) is fake.
- Requests for backend: none for Phase 1.

## 2026-12-17 00:20 | T2.8 Contact page | done (awaiting review)

- Branch: feat/T2.8-contact (based on feat/T2.7-events)
- Done: `/contact` from PDF pages 18 to 19: dark hero with chips, contact directory (Law Firm, Co., Ltd, Academy; fake phones `012-000-2xx`, `@example.com` emails, map link to a generic Phnom Penh search), opening hours, location card with a map placeholder. Plus the inquiry form from PLAN (not in the prototype): react-hook-form + Zod (`features/contact/schema.ts`, tested), field errors with `aria-invalid`/`aria-describedby`, focus on the first invalid field, form-level error (`role="alert"`), success panel that takes focus. `lib/api/client.ts` (`apiFetch`, `ApiError`, `submitInquiry`; relative `/api`, hand-written types until `pnpm api:types`). MSW 3 mock of `POST /api/inquiries` (`src/mocks/`, `public/mockServiceWorker.js`), on only when `NEXT_PUBLIC_API_MOCKING=enabled` (added to `.env.example`); `x@fail.example.com` returns 500 to show the error state.
- New dependencies (approved by user): react-hook-form, zod, @hookform/resolvers (form validation, named in CLAUDE.md stack); msw (dev, mocks until the endpoint is ready).
- Not done: real map embed (placeholder until T1.4 content); TanStack Query not used (one mutation; plain async submit is enough, add when client fetching grows). Without mocking and without a backend proxy, the form shows the form-level error (no `/api` route yet).
- Next step: T2.9 Membership info page.
- Files touched: frontend/src/features/contact/**, src/app/[locale]/(public)/contact/page.tsx, src/lib/api/client.ts, src/mocks/**, public/mockServiceWorker.js, src/messages/{en,km}.json, package.json, pnpm-lock.yaml, .prettierignore, eslint.config.mjs, ../.env.example
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓ (with and without mocking), prettier ✓. Browser (375, en and km): empty submit shows 4 field errors and focuses Name; bad phone error; mock 500 shows the alert; success panel takes focus; no overflow; one h1. 1280 en screenshot matches the prototype layout.
- Blockers / questions: none.
- Requests for backend: T2.3 `POST /api/inquiries` body `{ name, email, phone?, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km" }`; 201 `{ id }`; 400 `{ errors: { [field]: code } }` with codes nameRequired, nameTooLong, emailInvalid, phoneInvalid, topicRequired, messageTooShort, messageTooLong (the form shows its own text for each code); 429 when rate limited. Same rules as `frontend/src/features/contact/schema.ts`. Also a Next.js rewrite or Caddy route from `/api/*` to the backend (`API_PROXY_TARGET`).

## 2026-12-16 23:40 | T2.7 Events list and detail | done (awaiting review)

- Branch: feat/T2.7-events (based on feat/T2.6-trainers)
- Done: `/events` (PageHero, Upcoming events soonest first, Past events most recent first, empty state with a link to courses) and `/events/[slug]` (cream hero with date block, category and type, past badge; About this event; info card with date, time, venue, type, category; "No registration needed" note and link to Contact, per D12). No events design exists in the prototype; styled like the About and webinar pages. Upcoming/past split in `features/events/split.ts` (tested), computed in a `"use cache"` function with `cacheLife("hours")` because cacheComponents forbids reading the clock during render. next-intl `timeZone: "Asia/Phnom_Penh"` in `i18n/request.ts`. Messages `Events` (km draft).
- Data: 3 fake events with fake venues in `features/events/data.ts` until T2.2.
- Not done: loading and error states (static data; add with the API in T2.10). Unknown slugs show the localized not-found page with HTTP 200 + noindex (same as trainers).
- Next step: T2.8 Contact (PDF pages 18 to 19). User approved react-hook-form, zod, @hookform/resolvers and msw (MSW mock for `POST /api/inquiries` until T2.3 is ready).
- Files touched: frontend/src/features/events/**, src/app/[locale]/(public)/events/**, src/i18n/request.ts, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (7), build ✓. Checked at 1280 (en list, km detail) and 375 (km list and detail): no overflow, no console errors, one h1.
- Blockers / questions: none.
- Requests for backend: T2.2 events API, proposed fields: `GET /api/events` -> `[{ slug, title, category, type, startsAt, endsAt, venue, summary, imageUrl }]` (ISO 8601 with offset; upcoming first, plus `?when=past`); `GET /api/events/:slug` -> same plus `description: string[]` (or rich text). Please add to `docs/api-contract.md`.

## 2026-12-16 23:10 | T2.6 Trainers directory and profile | done (awaiting review)

- Branch: feat/T2.6-trainers (based on feat/T2.5-about-pages)
- Done: `/trainers` from PDF page 11 (dark red hero, breadcrumbs, card grid: photo placeholder, name, headline, Role, Expertise, View profile) and `/trainers/[id]` (no design in the prototype; cream hero like About with breadcrumbs, photo, category, name, headline, role, Trainer ID and category, then About, Credentials, Courses with this trainer or an empty state linking to the category catalog, back link). Profiles prerendered per trainer and locale. Components in `features/trainers/components/`; messages `Trainers` (en; km is a draft).
- Data: fake trainers from CLAUDE.md in `features/trainers/data.ts` until T2.1. The prototype's real trainer names were not used.
- Not done: loading and error states (data is static; add with the API in T2.1). Unknown trainer IDs render the localized not-found page with `noindex` but HTTP 200 (cacheComponents streams the shell first; a real 404 needs a proxy check, documented by Next.js).
- Next step: review, then push the stacked branches in order and open PRs (user said no pushing yet).
- Files touched: frontend/src/features/trainers/**, src/app/[locale]/(public)/trainers/**, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓, build ✓. Checked at 1280 (en, km) and 375 (km directory and profile): no overflow, no console errors, one h1 per page.
- Blockers / questions: none.
- Requests for backend: T2.1 trainers API, proposed public fields (no email or phone): `GET /api/trainers` -> `[{ id, name, category, headline, role, expertise, photoUrl }]`; `GET /api/trainers/:id` -> same plus `bio`, `credentials: string[]`, `courses: [{ code, title }]` (published courses only). Please add to `docs/api-contract.md` (T0.10).

## 2026-12-16 22:25 | Review fixes on the stacked branches | done (not pushed)

- Branch: feat/T2.5-about-pages (one commit on top; covers code from T1.2, T2.4 and T2.5)
- Done: `/ponytail-review` of the whole stack plus four parallel reviewers (React/Next, accessibility, Tailwind tokens and messages, browser). Fixed:
  - Localized 404: `[locale]/not-found.tsx` + `[locale]/[...rest]/page.tsx` (next-intl pattern), `NotFound` messages. Under cacheComponents the 404 HTML is an empty shell that the client fills in (status is 404; verified in headless Chrome: Khmer text, header, `lang="km"`).
  - Titles: layout title template `%s | Ann & Associates Academy`; Home keeps its full title (templates skip the same-level page).
  - `LocaleSwitcher` keeps the query string; `MainNav` and `MobileNav` mark the current group link by path and query (`currentLink` in `nav-items.ts`); all three read `useSearchParams` inside Suspense.
  - Accessibility: full-strength focus rings (`ring-ring`, global `outline-ring`, ring offset on the red button), white text on the red band and the footer academy name, `aria-current` on dropdown links, mobile menu lists labelled by their group heading, `scroll-pt-28` on `html` (replaces per-section `scroll-mt-28`) so focused items are not hidden under the sticky header.
  - Lean: `ExpertiseSection` uses `ArrowLink underline`; `MobileNav` lost its unused `useState`; `PageHero` academy name from messages; off-token hex replaced by `bg-charcoal-from`.
  - Proxy matcher only skips exact `api`, `admin`, `dev` segments (a future `/development` page would have skipped locale routing).
  - Vitest 5 added (`pnpm test`), first test `nav-items.test.ts`.
- Not done: the footer/header wordmark keeps its red (logotypes are exempt from contrast). Active nav text stays brand red by user decision (D13, below AA on white).
- Browser check (6 pages, 375/768/1280, en and km): no console errors, no overflow, no clipped Khmer text, menus and FAQ keyboard-usable, locale switch and anchors correct. Only quirk: ArrowDown on a closed desktop dropdown moves to the next item (Radix default; Enter/Space open it).
- Next step: when the user allows, push the six branches in order (T0.3, T0.5, T0.6, T1.2, T2.4, T2.5) and open one PR each; then T2.6 Trainers (PDF pages 11 to 12).
- Files touched: frontend/src/app/[locale]/{layout,page,not-found}.tsx, [...rest]/page.tsx, globals.css, proxy.ts, components/site/{LocaleSwitcher,MainNav,MobileNav,nav-items,nav-items.test,PageHero,SiteFooter,SplitIntro,ArrowLink,Logo,NextStep}.tsx, components/ui/{button,accordion,navigation-menu}.tsx, features/home/components/{CoreCoursesSection,ExpertiseSection,HeroSection}.tsx, features/about/components/WhatWeDoSections.tsx, messages/{en,km}.json, package.json, pnpm-lock.yaml
- Checks: lint ✓, typecheck ✓, tests ✓ (4), build ✓, prettier ✓.
- Blockers / questions: Vitest 5 officially supports Node 22, 24 and 26+; this machine runs Node 25 (tests pass). Pin Node 24 in CI.
- Requests for backend: none.

## 2026-12-17 00:30 | Session end | handoff

- Branches (stacked, merge in this order; none pushed): feat/T0.3-scaffold-frontend, feat/T0.5-design-system, feat/T0.6-i18n, feat/T1.2-site-layout, feat/T2.4-home-page, feat/T2.5-about-pages.
- Next step: in the new session (ponytail plugin now enabled), run `/ponytail-review` on `feat/T2.5-about-pages` against `main`, fix findings, then push the branches and open PRs. After that: T2.6 Trainers (PDF pages 11 to 12).
- Dev server stopped. Design PDF pages rendered to PNG with a PDFKit Swift script (poppler not installed); browser checks used a Chrome DevTools script (no Playwright installed yet).

## 2026-12-17 00:20 | T2.5 About pages | done (awaiting review)

- Branch: feat/T2.5-about-pages (based on feat/T2.4-home-page)
- Done: `/about` (Who we are, PDF pages 7 to 8) and `/about/what-we-do` (What we do, PDF pages 9 to 10). New shared site components: `PageHero` (breadcrumb, huge title with red dot, lead, action, tagline row), `Breadcrumbs`, `SplitIntro`, `NumberedList`, `ArrowLink` (hash links render a plain `<a>`), `NextStep` (Home's next-step section now uses it). Page sections in `features/about/components/`. New type token `text-mega`. Messages: `About`, `Breadcrumbs`, `NextStep` (en from the prototype, km draft). Home "Our Expertise" heading got `id="expertise"` for the "Explore our expertise" link. PLAN: added T2.4b (Home events and trainer highlights, later) on the T2.4 branch.
- Not done: PLAN's T2.5 line lists mission, vision, partners and achievements; the prototype has purpose and principles but no partners or achievements section. Followed the prototype, as for Home; add with T1.4 content if the Academy wants them. Photos are dark placeholders (T1.4).
- Next step: T2.6 Trainers directory and profile (PDF pages 11 to 12) with the fake trainers from CLAUDE.md, or push the branches for review.
- Files touched: frontend/src/components/site/{PageHero,Breadcrumbs,SplitIntro,NumberedList,ArrowLink,NextStep}.tsx; src/features/about/**; src/features/home/components/{NextStepSection,ExpertiseSection}.tsx; src/app/[locale]/(public)/about/**; src/app/globals.css; src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. Checked at 1280, 1024 and 375 px, en and km; in-page anchor works; no console errors.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-16 23:40 | T2.4 Home page | done (awaiting review)

- Branch: feat/T2.4-home-page (based on feat/T1.2-site-layout; merge the earlier branches first)
- Done: Home page from PDF pages 3 to 5 in `features/home/components/`: HeroSection (cream hero under the floating header, stats, dark card, featured course card), CoreCoursesSection (red band, 9 subjects linking to `/courses?category=<code>`, "We empower" audiences, curved edge), IntroSection (Who we are / What we do cards), ExpertiseSection (programs headline, Our Expertise poster and six items), VoicesSection (three testimonials), FaqSection (shadcn accordion, contact aside), NextStepSection. All text in `messages` under `Home` (en from the prototype; km is a first draft). Page metadata per locale. Placeholder `HomePage` messages removed.
- Not done: PLAN lists featured courses, upcoming events and trainer highlights for Home; the prototype has none of these sections except one featured course, so I followed the prototype. Featured course and hero stats are static in `features/home/data.ts` until the Courses API is wired (T2.10/T3.8). No photos: the hero card and expertise poster use the prototype's dark gradients until real images arrive (T1.4).
- Next step: confirm with the user whether Home also needs events and trainer sections; then T2.5 About pages (PDF pages 7 to 10) or T1.3 base components.
- Files touched: frontend/src/features/home/**, src/app/[locale]/page.tsx, src/components/ui/accordion.tsx (shadcn), src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓ (/en and /km static), tests n/a. Checked at 1280 and 375 px in en and km; FAQ opens and closes; no console errors.
- Blockers / questions: FAQ answers are written by me from facts in the prototype (language shown per course, certificate of completion, fees in USD); the Academy must approve them. Subject-to-category mapping (Cybersecurity to IT; Business Management, Digital Marketing and Financial Management to BUS; Tax Planning to TAX) needs sign-off.
- Requests for backend: a way to mark a course or offering as featured for the Home hero (for example `GET /api/courses?featured=true`).

## 2026-12-16 23:00 | T1.2 Site layout | done (awaiting review)

- Branch: feat/T1.2-site-layout (based on feat/T0.6-i18n; merge T0.3, T0.5, T0.6, then this)
- Done: `SiteHeader` (floating white bar, wordmark logo, nav pill group with Training and About dropdowns via shadcn NavigationMenu, Membership, Contact, compact locale switch, red Login / Register), `MobileNav` (below lg: sheet with grouped links, locale switch, Login), `SiteFooter` (dark footer: logo, Contact us, address, phone, email, Follow us, copyright year via `"use cache"`). Skip-to-content link; `<main id="main-content">` now lives in `app/[locale]/layout.tsx`, so pages render a `<div>`, not `<main>`. Nav config in `components/site/nav-items.ts`; contact details in `lib/site-config.ts` (fake: 012-000-111, academy@example.com, placeholder address and social URLs). Resources menu (Certificates, News) hidden (D11). Khmer: eyebrow 0.875rem.
- Routes the nav links to (pages not built yet, so they 404 for now): `/courses` (+ `?duration=short|long`, `?mode=online_live`), `/events`, `/about`, `/about/what-we-do`, `/trainers`, `/membership`, `/contact`, `/login`. T1.1 should confirm these in `docs/sitemap.md`.
- Not done: official logo file (text wordmark for now, T1.4 content request).
- Next step: T1.3 base components (`/dev/components`), or T2.4 Home page from PDF pages 3 to 5.
- Files touched: frontend/src/components/site/{SiteHeader,SiteFooter,MainNav,MobileNav,Logo,LocaleSwitcher,SocialIcons}.tsx, nav-items.ts; src/components/ui/{navigation-menu,sheet}.tsx (shadcn); src/lib/site-config.ts; src/app/[locale]/{layout,page}.tsx; src/app/globals.css; src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. Checked in Chrome at 1280, 768 and 375 px (en and km), Training dropdown open, mobile menu open with focus on Close; no console errors.
- Blockers / questions: "Online learning" links to live webinars (`online_live`, D3); video learning is out of Phase 1 scope.
- Requests for backend: none.

## 2026-12-16 22:30 | T0.6 i18n | done (awaiting review)

- Branch: feat/T0.6-i18n (based on feat/T0.5-design-system; merge T0.3, then T0.5, then this)
- Done: next-intl 4.17 with locale routing `/en` and `/km` (D7). `src/i18n/{routing,navigation,request}.ts`, `src/proxy.ts` (Next 16 renamed middleware to proxy), plugin in `next.config.ts`, locale read through `next/root-params`, so `/en` and `/km` are statically prerendered. `localeDetection: false`: everyone lands on `/en`; Khmer is chosen with the switcher. `messages/en.json` and `km.json` (Khmer strings are a first draft; need a native speaker check), typed keys via `src/global.d.ts`. `LocaleSwitcher` in `components/site` (reused by the header in T1.2). Root layout moved to `app/[locale]/layout.tsx`; `/dev/*` (and later `/admin`) have their own English-only root layout and are skipped by the proxy. Fonts shared from `app/fonts.ts`. Khmer typography override (no negative tracking, taller lines).
- Not done: nothing for this task. Starter files in `frontend/public/*.svg` are unused now; delete when convenient (left in place, deleting files needs your OK).
- Next step: T1.2 site layout. Build `SiteHeader` (logo, Training/About/Resources dropdowns, Membership, Contact, Login / Register, locale switch, mobile menu) and `SiteFooter` from PDF pages 1 and 2 with fake contact details; hide Certificates and News (D11).
- Files touched: frontend/{next.config.ts,package.json,pnpm-lock.yaml,pnpm-workspace.yaml,src/proxy.ts,src/global.d.ts,src/i18n/_,src/messages/_,src/app/[locale]/{layout,page}.tsx,src/app/dev/layout.tsx,src/app/fonts.ts,src/app/globals.css,src/components/site/LocaleSwitcher.tsx}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. `/` 307 to `/en`, `/en` and `/km` 200 with the right `lang`, switcher changes the sample string, `/dev/tokens` 200 without a locale.
- Blockers / questions: next-intl pulls `@parcel/watcher` and `@swc/core` (its message extractor); their install scripts are blocked in `pnpm-workspace.yaml` like `sharp`.
- Requests for backend: none.

## 2026-12-16 22:05 | T0.5 Design system base | done (awaiting review)

- Branch: feat/T0.5-design-system (based on feat/T0.3-scaffold-frontend; merge T0.3 first)
- Done: shadcn/ui init (radix base, `radix-nova` style, lucide icons; adds `radix-ui`, `class-variance-authority`, `cn` (shadcn's clsx+tailwind-merge replacement), `tw-animate-css`, `shadcn`). Tokens sampled from the prototype into `src/app/globals.css`: brand red #e93d36, deep red #b63433, red section gradient, ink #252422, cream #f5f4ef, page #f9fbfc, charcoal, footer #18211b, six category colors (AI, LAW, TAX, HR, IT, BUS), five card statuses, radius 16px base, type scale (`text-display`, `text-title`, `text-subtitle`, `text-lead`, `.eyebrow`, `.container-site`). Fonts via `next/font`: Google Sans Flex (Latin), Kantumruy Pro (Khmer fallback in the same stack), Google Sans Code for course codes and IDs. Button restyled as brand pills (default, outline, secondary, inverse, ghost, link). `/dev/tokens` page (404 in production).
- Not done: dark mode (prototype is light only).
- Next step: T0.6 i18n. Install next-intl, move the root layout under `src/app/[locale]/`, add `messages/en.json` and `km.json`, locale routing `/en` and `/km`. Then T1.2 header and footer from PDF pages 1 to 2.
- Files touched: frontend/{components.json,package.json,pnpm-lock.yaml,src/app/globals.css,src/app/layout.tsx,src/app/dev/tokens/page.tsx,src/components/ui/button.tsx,src/lib/utils.ts}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a; `/dev/tokens` checked at 1280 and 375 px (headless Chrome).
- Blockers / questions: Google Sans Code for codes is my choice (the prototype uses a monospace face; CLAUDE.md names only the two text fonts). Confirm or name another.
- Requests for backend: none.

## 2026-12-16 21:50 | T0.3 Scaffold frontend | done (awaiting review)

- Branch: feat/T0.3-scaffold-frontend
- Done: `create-next-app@latest` (Next.js 16.5.1, React 19.3, Tailwind 4.3, ESLint 10, TypeScript strict, App Router, `src/`, alias `@/*`) scaffolded in a temp folder and moved into `frontend/`, keeping the T0.2 placeholder tree. Added Prettier + eslint-config-prettier, scripts `typecheck` (`next typegen && tsc --noEmit`), `format`, `format:check`. pnpm 12.29 installed globally (Node 25 has no corepack).
- Not done: `pnpm test` script (Vitest arrives with the first unit tests).
- Next step: T0.5 design system base. Extract tokens from the prototype PDF (pages rendered with PDFKit; poppler is not installed), install shadcn/ui, set up Google Sans Flex + Kantumruy Pro, build `/dev/tokens`.
- Files touched: frontend/{package.json,pnpm-lock.yaml,pnpm-workspace.yaml,next.config.ts,tsconfig.json,eslint.config.mjs,.prettierrc.json,.prettierignore,AGENTS.md,README.md,public/_,src/app/_}
- Checks: lint ✓, typecheck ✓, build ✓, dev serves 200 ✓, tests n/a
- Blockers / questions: `create-next-app` default pins ESLint 10 while eslint-plugin-import / jsx-a11y declare peers up to 9; lint runs fine, warning only. Design PDF uses real names and contacts (trainers, phones, emails, address); pages will use the fake data from CLAUDE.md instead. PDF includes payment QR and certificate UI, which are out of Phase 1 scope.
- Requests for backend: none.

## 2026-12-16 21:15 | T0.2 Repo skeleton | in progress

- Branch: feat/T0.2-repo-skeleton
- Done: README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml (PostgreSQL 16, Mailpit), docs/ (progress, decisions, api-contract and sitemap placeholders), .claude/agents/ (advisor, coder, explorer). frontend/ folder tree from CLAUDE.md "Frontend structure" (placeholders only, no app code) with frontend/README.md; backend/ placeholder README only. Local git repo created.
- Not done: push to GitHub; protect `main` (PR plus 1 review); coworker clone test.
- Verified locally: `docker compose up -d` (Docker via Colima) starts PostgreSQL 16.16 and Mailpit, both healthy; Mailpit UI returns 200 on :8025.
- Next step: create the private GitHub repo `aa-ams`, push `main` and `feat/T0.2-repo-skeleton`, protect `main` (note: a free personal account cannot protect branches on a private repo; may need an organization or GitHub Pro), add the coworker as collaborator.
- Files touched: frontend/**, backend/README.md, README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml, docs/_, .claude/agents/_
- Checks: lint n/a, typecheck n/a, tests n/a (no apps yet); compose config ✓, compose up ✓
- Blockers / questions: package manager not decided (README leaves commands out); design PDF in repo root is git-ignored (`*.pdf`); GitHub repo owner and URL needed.
- Requests for backend: confirm API port 3001 and `/api` prefix (used in .env.example); confirm DATABASE_URL variable name works for your ORM choice.
