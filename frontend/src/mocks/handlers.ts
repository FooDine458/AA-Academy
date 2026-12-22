import { delay, http, HttpResponse, passthrough } from "msw";
import type { ZodType } from "zod";

import {
  otpSchema,
  profileInputSchema,
  type OtpInput,
  type ProfileInput,
} from "@/features/account/schema";
import {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  nextCourseCode,
  type CourseCategory,
  type CourseLevel,
} from "@/features/admin/courses/code";
import {
  canArchiveCourse,
  canEditCourse,
  canPublishCourse,
} from "@/features/admin/courses/permissions";
import { courseRequestSchema, isoToLocalInput } from "@/features/admin/courses/schema";
import { eventRequestSchema, type EventRequestInput } from "@/features/admin/events/schema";
import { nextEventSlug } from "@/features/admin/events/slug";
import { buildAdminDashboard } from "@/features/admin/dashboard/compute";
import {
  canSetInquiryStatus,
  INQUIRY_STATUSES,
  matchesInquiryFilters,
  parseInquiryFilters,
  type InquiryStatus,
} from "@/features/admin/inquiries/rules";
import { buildAdminReport, parseReportFilters } from "@/features/admin/reports/compute";
import {
  cambodiaDay,
  canSetRegistrationStatus,
  matchesRegistrationFilters,
  parseRegistrationFilters,
} from "@/features/admin/registrations/rules";
import { studentEnrollments, studentsFromRegistrations } from "@/features/admin/students/rules";
import {
  nextTrainerId,
  photoProblem,
  trainerRequestSchema,
  type TrainerRequestInput,
} from "@/features/admin/trainers/schema";
import { createStaffSchema, type CreateStaffInput } from "@/features/admin/users/schema";
import { loginSchema, registerRequestSchema } from "@/features/auth/schema";
import { courses } from "@/features/catalog/data";
import { inquirySchema, type InquiryInput } from "@/features/contact/schema";
import { enrollmentSchema, type EnrollmentInput } from "@/features/enrollment/schema";
import type {
  AdminCourse,
  AdminCourseInput,
  AdminEvent,
  AdminInquiry,
  AdminRegistration,
  AdminTrainer,
  StudentEnrollment,
} from "@/lib/api/client";
import { assignableRoles, can, removableRoles } from "@/lib/auth/permissions";

import type { StoredAdminCourse } from "./admin-courses";
import type { StoredAdminEvent } from "./admin-events";
import type { StoredAdminTrainer } from "./admin-trainers";
import { seedAdminRegistrations } from "./admin-registrations";
import { publicStaffUser, type MockStaffAccount } from "./staff";

// 400 with the first error per field, the shape the forms map onto fields.
async function invalid(schema: ZodType, request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return null;
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues)
    errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return HttpResponse.json({ errors }, { status: 400 });
}

const ok = (status = 200) => HttpResponse.json(null, { status });

/*
 * Session (T4.4). The real API sets httpOnly cookies; MSW can only mock cookies that JavaScript
 * can read, so in mock mode they are plain cookies. aa_access is short-lived (60 s here, 15 min
 * for real) so the refresh path runs in dev; aa_refresh holds the email for /auth/me.
 * Staff emails get the role of their account in mocks/staff.ts; any other email is a student.
 */
function sessionCookies(email: string, maxAge = { access: 60, refresh: 86400 }) {
  const h = new Headers();
  h.append("Set-Cookie", `aa_access=1; Path=/; Max-Age=${maxAge.access}; SameSite=Lax`);
  h.append(
    "Set-Cookie",
    `aa_refresh=${encodeURIComponent(email)}; Path=/; Max-Age=${maxAge.refresh}; SameSite=Lax`,
  );
  return h;
}

// Staff accounts (T5.2) live in the dev-only mock store (/dev/mock-staff) so accounts created
// in the Users screen work across tabs, reloads and private windows on this dev server.
const STAFF_STORE = "/dev/mock-staff";
const studentUser = (email: string) => ({
  id: "STU-2026-00003",
  name: "SOK Malis",
  email,
  role: "student" as const,
});

type StaffStoreData = { users?: MockStaffAccount[]; deletedEmails?: string[] };

async function fetchStaffStore(): Promise<{
  accounts: MockStaffAccount[];
  deletedEmails: string[];
}> {
  try {
    const response = await fetch(STAFF_STORE, { cache: "no-store" });
    if (!response.ok) return { accounts: [], deletedEmails: [] };
    const data = (await response.json()) as StaffStoreData;
    return { accounts: data.users ?? [], deletedEmails: data.deletedEmails ?? [] };
  } catch {
    return { accounts: [], deletedEmails: [] };
  }
}

const fetchStaffAccounts = async () => (await fetchStaffStore()).accounts;

const findStaffAccount = async (email: string) =>
  (await fetchStaffAccounts()).find((account) => account.email === email.trim().toLowerCase());

// Deleted staff accounts lose their sessions and can no longer sign in.
async function isDeletedStaffEmail(email: string) {
  const trimmed = email.trim().toLowerCase();
  const { accounts, deletedEmails } = await fetchStaffStore();
  return deletedEmails.includes(trimmed) && !accounts.some((account) => account.email === trimmed);
}

async function mockUser(email: string) {
  const staff = await findStaffAccount(email);
  if (staff) {
    return { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
  }
  return studentUser(email);
}

const hasSession = (cookies: Partial<Record<string, string>>) =>
  Boolean(cookies.aa_access && cookies.aa_refresh);
const sessionEmail = (cookies: Partial<Record<string, string>>) =>
  decodeURIComponent(cookies.aa_refresh ?? "");
const hasActiveSession = async (cookies: Partial<Record<string, string>>) =>
  hasSession(cookies) && !(await isDeletedStaffEmail(sessionEmail(cookies)));

// Saved profile for enrolled students (T4.7 GET/PATCH /api/me/profile); fake data only.
const mockProfile = (email: string) => ({
  studentId: studentUser(email).id,
  name: studentUser(email).name,
  email,
  phone: "012-000-042",
  organization: "Example Co., Ltd",
  position: "Operations Manager",
});
const profileEdits = new Map<string, ReturnType<typeof mockProfile>>();
const currentProfile = (email: string) => profileEdits.get(email) ?? mockProfile(email);

// Fake enrollments covering confirmed, pending and cancelled states (T4.7 GET /api/me/enrollments).
const mockEnrollments: StudentEnrollment[] = [
  {
    reference: "ENR-2026-000011",
    courseCode: "AI2602-101",
    courseTitle: "Double Your Productivity With AI",
    category: "AI",
    mode: "in_person",
    startsAt: "2026-12-21T17:30:00+07:00",
    endsAt: "2026-12-24T19:30:00+07:00",
    venue: "Example Business Center, Phnom Penh",
    fee: 25,
    status: "confirmed",
    enrolledAt: "2026-12-17T10:30:00+07:00",
  },
  {
    reference: "ENR-2026-000010",
    courseCode: "HR2701-101",
    courseTitle: "People & Culture Foundations",
    category: "HR",
    mode: "in_person",
    startsAt: "2027-01-16T08:30:00+07:00",
    endsAt: "2027-01-16T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 30,
    status: "pending",
    enrolledAt: "2026-12-16T14:15:00+07:00",
  },
  {
    reference: "ENR-2026-000006",
    courseCode: "LAW2701-101",
    courseTitle: "Cambodian Company Law Essentials",
    category: "LAW",
    mode: "in_person",
    startsAt: "2027-01-09T08:30:00+07:00",
    endsAt: "2027-01-16T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 45,
    status: "confirmed",
    enrolledAt: "2026-12-10T09:00:00+07:00",
  },
  {
    reference: "ENR-2026-000003",
    courseCode: "TAX2701-101",
    courseTitle: "Tax Compliance Fundamentals for SMEs",
    category: "TAX",
    mode: "in_person",
    startsAt: "2027-01-23T08:30:00+07:00",
    endsAt: "2027-01-23T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 35,
    status: "cancelled",
    enrolledAt: "2026-12-02T11:20:00+07:00",
  },
];

const unauthorized = () => HttpResponse.json({ code: "unauthorized" }, { status: 401 });

/** /api/me/* is for students: 401 signed out, 403 for staff. */
async function studentOnly(cookies: Partial<Record<string, string>>) {
  if (!hasSession(cookies)) return unauthorized();
  return (await mockUser(sessionEmail(cookies))).role === "student" ? null : forbidden();
}

/** Enrollments made through the form in this dev session (the fixed list above covers the seed). */
async function newEnrollments(email: string): Promise<StudentEnrollment[]> {
  const seeded = new Set(seedAdminRegistrations.map((r) => r.reference));
  return (await readRegistrations()).flatMap((r) => {
    const course = courses.find((c) => c.code === r.courseCode);
    if (seeded.has(r.reference) || r.email !== email || !course) return [];
    const { mode, startsAt, endsAt, venue, fee } = course;
    const { reference, courseCode, courseTitle, category, status, enrolledAt } = r;
    return {
      reference,
      courseCode,
      courseTitle,
      category,
      status,
      enrolledAt,
      mode,
      startsAt,
      endsAt,
      venue,
      fee,
    };
  });
}

/*
 * Auth mocks (T4.3). Login: password "password123" works for any email, except
 * unverified@example.com (403 email_not_verified) and locked@example.com (429).
 * Verify and reset: token "expired" fails. Any email @fail.example.com gives a 500.
 * Register, resend and forgot always answer the same way, so they reveal no accounts.
 */
const authHandlers = [
  http.get("/api/auth/me", async ({ cookies }) =>
    (await hasActiveSession(cookies))
      ? HttpResponse.json({ user: await mockUser(sessionEmail(cookies)) })
      : HttpResponse.json({ code: "unauthorized" }, { status: 401 }),
  ),
  http.post("/api/auth/refresh", ({ cookies }) =>
    cookies.aa_refresh
      ? HttpResponse.json(null, { headers: sessionCookies(decodeURIComponent(cookies.aa_refresh)) })
      : HttpResponse.json({ code: "unauthorized" }, { status: 401 }),
  ),
  http.post("/api/auth/logout", () =>
    HttpResponse.json(null, { headers: sessionCookies("", { access: 0, refresh: 0 }) }),
  ),
  http.get("/api/me/profile", async ({ cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const email = sessionEmail(cookies);
    await delay(250);
    if (email === "profilefail@example.com") return ok(500);
    return HttpResponse.json({ profile: currentProfile(email) });
  }),
  http.patch("/api/me/profile", async ({ request, cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as ProfileInput | null;
    const bad = await invalid(profileInputSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const email = sessionEmail(cookies);
    if (email === "profilefail@example.com") return ok(500);
    const base = currentProfile(email);
    const updated = {
      ...base,
      name: body.name.trim(),
      phone: body.phone.trim(),
      organization: body.organization.trim(),
      position: body.position.trim(),
    };
    profileEdits.set(email, updated);
    return HttpResponse.json({ profile: updated });
  }),
  http.get("/api/me/enrollments", async ({ cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    await delay(300);
    const email = sessionEmail(cookies);
    if (email === "profilefail@example.com") return ok(500);
    if (email === "empty@example.com") return HttpResponse.json({ enrollments: [] });
    return HttpResponse.json({
      enrollments: [...(await newEnrollments(email)), ...mockEnrollments],
    });
  }),
  // T4.9: 6-digit email OTP (D6). Any email gets a code; "000000" is wrong, "111111" expired,
  // "999999" too many tries; "123456" links 2 guest enrollments (0 for empty@example.com).
  // rate@example.com gets 429 too_many_requests and linkfail@example.com a 500.
  http.post("/api/me/link-enrollments/request", async ({ cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    await delay(600);
    const email = sessionEmail(cookies);
    if (email === "linkfail@example.com") return ok(500);
    if (email === "rate@example.com")
      return HttpResponse.json({ code: "too_many_requests" }, { status: 429 });
    return HttpResponse.json({ sentTo: email, expiresInSeconds: 600 });
  }),
  http.post("/api/me/link-enrollments/confirm", async ({ request, cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as OtpInput | null;
    const bad = await invalid(otpSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(600);
    const email = sessionEmail(cookies);
    if (email === "linkfail@example.com") return ok(500);
    if (body.code === "999999")
      return HttpResponse.json({ code: "too_many_attempts" }, { status: 429 });
    if (body.code === "111111") return HttpResponse.json({ code: "otp_expired" }, { status: 400 });
    if (body.code === "123456")
      return HttpResponse.json({ linked: email === "empty@example.com" ? 0 : 2 });
    return HttpResponse.json({ code: "otp_invalid" }, { status: 400 });
  }),
  http.post("/api/auth/login", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string; password?: string } | null;
    const bad = await invalid(loginSchema, request);
    if (bad) return bad;
    await delay(500);
    if (body?.email?.endsWith("@fail.example.com")) return ok(500);
    if (body?.email === "locked@example.com")
      return HttpResponse.json({ code: "too_many_attempts" }, { status: 429 });
    if (await isDeletedStaffEmail(body?.email ?? ""))
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    const staff = await findStaffAccount(body?.email ?? "");
    const expectedPassword = staff?.password ?? "password123";
    if (body?.password !== expectedPassword)
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    if (body.email === "unverified@example.com")
      return HttpResponse.json({ code: "email_not_verified" }, { status: 403 });
    return HttpResponse.json(
      {
        user: staff
          ? { id: staff.id, name: staff.name, email: staff.email, role: staff.role }
          : studentUser(body.email!),
      },
      { headers: sessionCookies(body.email!) },
    );
  }),
  http.post("/api/auth/register", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string } | null;
    const bad = await invalid(registerRequestSchema, request);
    if (bad) return bad;
    await delay(600);
    return ok(body?.email?.endsWith("@fail.example.com") ? 500 : 202);
  }),
  ...["/api/auth/verify-email", "/api/auth/reset-password"].map((path) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json().catch(() => null)) as { token?: string } | null;
      await delay(500);
      return body?.token && body.token !== "expired"
        ? ok()
        : HttpResponse.json({ code: "token_invalid" }, { status: 400 });
    }),
  ),
  ...["/api/auth/verify-email/resend", "/api/auth/forgot-password"].map((path) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json().catch(() => null)) as { email?: string } | null;
      await delay(500);
      return ok(body?.email?.endsWith("@fail.example.com") ? 500 : 202);
    }),
  ),
];

// Admin staff accounts (T5.2): accounts.manage only, limited to the roles the caller may manage.
const adminUsersHandlers = [
  http.get("/api/admin/users", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "accounts.manage")) return forbidden();
    await delay(300);
    const accounts = await fetchStaffAccounts();
    return HttpResponse.json({ users: accounts.map(publicStaffUser) });
  }),
  http.post("/api/admin/users", async ({ request, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (!can(me.role, "accounts.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as CreateStaffInput | null;
    const bad = await invalid(createStaffSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (!assignableRoles(me.role).includes(body.role)) return roleNotAllowed();
    await delay(500);
    const response = await fetch(STAFF_STORE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as {
      user?: ReturnType<typeof publicStaffUser>;
      code?: string;
    } | null;
    if (response.status === 409 && data?.code === "email_taken")
      return HttpResponse.json({ code: "email_taken" }, { status: 409 });
    if (!response.ok || !data?.user)
      return HttpResponse.json({ code: "server_error" }, { status: 500 });
    return HttpResponse.json({ user: data.user }, { status: 201 });
  }),
  http.delete("/api/admin/users/:id", async ({ params, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (!can(me.role, "accounts.manage")) return forbidden();
    const id = String(params.id);
    if (id === me.id) return HttpResponse.json({ code: "cannot_delete_self" }, { status: 409 });
    const target = (await fetchStaffAccounts()).find((account) => account.id === id);
    if (target && !removableRoles(me.role).includes(target.role)) return roleNotAllowed();
    await delay(400);
    const response = await fetch(`${STAFF_STORE}?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = (await response.json().catch(() => null)) as { code?: string } | null;
    if (response.status === 404 && data?.code === "user_not_found")
      return HttpResponse.json({ code: "user_not_found" }, { status: 404 });
    if (!response.ok) return HttpResponse.json({ code: "server_error" }, { status: 500 });
    return ok();
  }),
];

/*
 * Admin courses and webinars (T5.4, draft for T5.3). Admins and Coordinators read, create and
 * edit drafts; only Admins publish, archive, delete or edit published courses (D4). Codes come
 * from nextCourseCode; deleted courses stay in the store so their codes stay reserved (D1).
 * Published codes never change, so category, level and part are locked once published.
 */
const COURSE_STORE = "/dev/mock-courses";
const forbidden = () => HttpResponse.json({ code: "forbidden" }, { status: 403 });
const roleNotAllowed = () => HttpResponse.json({ code: "role_not_allowed" }, { status: 403 });
const courseNotFound = () => HttpResponse.json({ code: "course_not_found" }, { status: 404 });

async function readCourses(): Promise<StoredAdminCourse[]> {
  const response = await fetch(COURSE_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock course store unavailable");
  return ((await response.json()) as { courses: StoredAdminCourse[] }).courses;
}

async function writeCourses(courses: StoredAdminCourse[]) {
  const response = await fetch(COURSE_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courses }),
  });
  if (!response.ok) throw new Error("mock course store unavailable");
}

async function staffRole(cookies: Partial<Record<string, string>>) {
  if (!(await hasActiveSession(cookies))) return "signed_out" as const;
  return (await mockUser(sessionEmail(cookies))).role;
}

function publicCourse(course: StoredAdminCourse): AdminCourse {
  const copy = { ...course };
  delete copy.deleted;
  return copy;
}
const startYear = (iso: string) => Number(isoToLocalInput(iso).slice(0, 4));
const sameIdentity = (a: AdminCourseInput | AdminCourse, b: AdminCourse) =>
  a.category === b.category && a.level === b.level && a.part === b.part;

/** Applies one change to a stored course and saves it; `change` may answer with an error. */
async function updateCourse(
  id: string,
  change: (course: StoredAdminCourse, all: StoredAdminCourse[]) => Response | StoredAdminCourse,
) {
  const all = await readCourses();
  const index = all.findIndex((course) => course.id === id && !course.deleted);
  if (index === -1) return courseNotFound();
  const result = change(all[index], all);
  if (result instanceof Response) return result;
  all[index] = { ...result, updatedAt: new Date().toISOString() };
  await writeCourses(all);
  return HttpResponse.json({ course: publicCourse(all[index]) });
}

const adminCoursesHandlers = [
  http.get("/api/admin/courses", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const courses = (await readCourses())
      .filter((course) => !course.deleted)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(publicCourse);
    return HttpResponse.json({ courses });
  }),
  // Registered before /:id so "code-preview" is not read as a course id.
  http.get("/api/admin/courses/code-preview", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const params = new URL(request.url).searchParams;
    const category = params.get("category") as CourseCategory;
    const level = params.get("level") as CourseLevel;
    const year = Number(params.get("year"));
    const part = params.get("part") ? Number(params.get("part")) : null;
    if (
      !COURSE_CATEGORIES.includes(category) ||
      !COURSE_LEVELS.includes(level) ||
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2099
    ) {
      return HttpResponse.json({ code: "invalid_query" }, { status: 400 });
    }
    const existingCodes = (await readCourses()).map((course) => course.code);
    return HttpResponse.json({
      code: nextCourseCode({ existingCodes, category, level, part, year }),
    });
  }),
  http.get("/api/admin/courses/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const course = (await readCourses()).find((c) => c.id === params.id && !c.deleted);
    return course ? HttpResponse.json({ course: publicCourse(course) }) : courseNotFound();
  }),
  http.post("/api/admin/courses", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as AdminCourseInput | null;
    const bad = await invalid(courseRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readCourses();
    const now = new Date().toISOString();
    // Next number after the highest existing id (ids are never reused, so not all.length + 1).
    const nextId = Math.max(0, ...all.map((c) => Number(c.id.slice(-5)) || 0)) + 1;
    const course: StoredAdminCourse = {
      ...body,
      id: `crs-2026-${String(nextId).padStart(5, "0")}`,
      code: nextCourseCode({
        existingCodes: all.map((c) => c.code),
        category: body.category,
        level: body.level,
        part: body.part,
        year: startYear(body.startsAt),
      }),
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    await writeCourses([...all, course]);
    return HttpResponse.json({ course: publicCourse(course) }, { status: 201 });
  }),
  http.patch("/api/admin/courses/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as AdminCourseInput | null;
    const bad = await invalid(courseRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    return updateCourse(String(params.id), (course, all) => {
      if (!canEditCourse(role, course.status)) return forbidden();
      if (course.status !== "draft" && !sameIdentity(body, course)) {
        return HttpResponse.json({ code: "code_locked" }, { status: 409 });
      }
      const identityChanged =
        !sameIdentity(body, course) || startYear(body.startsAt) !== startYear(course.startsAt);
      // A draft whose category, level, part or start year changes gets a new code; the old
      // one stays reserved because it is never handed out again.
      const code =
        course.status === "draft" && identityChanged
          ? nextCourseCode({
              existingCodes: all.map((c) => c.code),
              category: body.category,
              level: body.level,
              part: body.part,
              year: startYear(body.startsAt),
            })
          : course.code;
      return { ...course, ...body, code };
    });
  }),
  http.post("/api/admin/courses/:id/publish", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    return updateCourse(String(params.id), (course) =>
      canPublishCourse(role, course.status)
        ? { ...course, status: "published" }
        : HttpResponse.json({ code: "invalid_status" }, { status: 409 }),
    );
  }),
  http.post("/api/admin/courses/:id/archive", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    return updateCourse(String(params.id), (course) =>
      canArchiveCourse(role, course.status)
        ? { ...course, status: "archived" }
        : HttpResponse.json({ code: "invalid_status" }, { status: 409 }),
    );
  }),
  http.delete("/api/admin/courses/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    const all = await readCourses();
    const course = all.find((c) => c.id === params.id && !c.deleted);
    if (!course) return courseNotFound();
    course.deleted = true;
    await writeCourses(all);
    return ok();
  }),
];

/*
 * Admin trainers (T5.5 draft). Admins and Coordinators manage trainers (PLAN permissions).
 * TRN- IDs are generated on create and stay reserved after a delete. A trainer who is still
 * assigned to a course cannot be deleted (409 trainer_in_use). Photo uploads get a presigned-
 * style URL on the dev-only /dev/mock-uploads route instead of R2/S3.
 */
const TRAINER_STORE = "/dev/mock-trainers";
const UPLOAD_STORE = "/dev/mock-uploads";
const trainerNotFound = () => HttpResponse.json({ code: "trainer_not_found" }, { status: 404 });

async function readTrainers(): Promise<StoredAdminTrainer[]> {
  const response = await fetch(TRAINER_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock trainer store unavailable");
  return ((await response.json()) as { trainers: StoredAdminTrainer[] }).trainers;
}

async function writeTrainers(trainers: StoredAdminTrainer[]) {
  const response = await fetch(TRAINER_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trainers }),
  });
  if (!response.ok) throw new Error("mock trainer store unavailable");
}

function publicTrainer(trainer: StoredAdminTrainer): AdminTrainer {
  const copy = { ...trainer };
  delete copy.deleted;
  return copy;
}

const adminTrainersHandlers = [
  http.get("/api/admin/trainers", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const trainers = (await readTrainers())
      .filter((trainer) => !trainer.deleted)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(publicTrainer);
    return HttpResponse.json({ trainers });
  }),
  http.get("/api/admin/trainers/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const trainer = (await readTrainers()).find((t) => t.id === params.id && !t.deleted);
    return trainer ? HttpResponse.json({ trainer: publicTrainer(trainer) }) : trainerNotFound();
  }),
  http.post("/api/admin/trainers", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as TrainerRequestInput | null;
    const bad = await invalid(trainerRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readTrainers();
    const now = new Date().toISOString();
    const trainer: StoredAdminTrainer = {
      ...body,
      id: nextTrainerId(
        all.map((t) => t.id),
        new Date().getFullYear(),
      ),
      createdAt: now,
      updatedAt: now,
    };
    await writeTrainers([...all, trainer]);
    return HttpResponse.json({ trainer: publicTrainer(trainer) }, { status: 201 });
  }),
  http.patch("/api/admin/trainers/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as TrainerRequestInput | null;
    const bad = await invalid(trainerRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readTrainers();
    const index = all.findIndex((t) => t.id === params.id && !t.deleted);
    if (index === -1) return trainerNotFound();
    all[index] = { ...all[index], ...body, updatedAt: new Date().toISOString() };
    await writeTrainers(all);
    return HttpResponse.json({ trainer: publicTrainer(all[index]) });
  }),
  http.delete("/api/admin/trainers/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(400);
    const all = await readTrainers();
    const trainer = all.find((t) => t.id === params.id && !t.deleted);
    if (!trainer) return trainerNotFound();
    const courses = (await readCourses()).filter(
      (course) => !course.deleted && course.trainerId === trainer.id,
    );
    if (courses.length > 0) {
      return HttpResponse.json(
        { code: "trainer_in_use", courses: courses.map((course) => course.code) },
        { status: 409 },
      );
    }
    trainer.deleted = true;
    await writeTrainers(all);
    return ok();
  }),
  // Presigned-upload stand-in: same rules as the photo picker (JPEG, PNG or WebP up to 2 MB).
  http.post("/api/admin/uploads/trainer-photo", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request.json().catch(() => null)) as {
      contentType?: string;
      size?: number;
    } | null;
    if (photoProblem({ type: body?.contentType ?? "", size: body?.size ?? Infinity })) {
      return HttpResponse.json({ code: "photo_invalid" }, { status: 400 });
    }
    const url = `${UPLOAD_STORE}/${crypto.randomUUID()}`;
    return HttpResponse.json({ uploadUrl: url, photoUrl: url });
  }),
];

/*
 * Admin registrations (T5.6 draft). Admins and Coordinators view, filter and confirm or cancel
 * registrations. Filters arrive as query params, newest first. One course code = one offering.
 */
const REGISTRATION_STORE = "/dev/mock-registrations";
const registrationNotFound = () =>
  HttpResponse.json({ code: "registration_not_found" }, { status: 404 });

async function readRegistrations(): Promise<AdminRegistration[]> {
  const response = await fetch(REGISTRATION_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock registration store unavailable");
  return ((await response.json()) as { registrations: AdminRegistration[] }).registrations;
}

async function writeRegistrations(registrations: AdminRegistration[]) {
  const response = await fetch(REGISTRATION_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ registrations }),
  });
  if (!response.ok) throw new Error("mock registration store unavailable");
}

const adminRegistrationsHandlers = [
  http.get("/api/admin/registrations", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseRegistrationFilters(new URL(request.url).searchParams);
    const registrations = (await readRegistrations())
      .filter((r) => matchesRegistrationFilters(r, filters))
      .sort((a, b) => Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt));
    return HttpResponse.json({ registrations });
  }),
  http.get("/api/admin/registrations/:reference", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const registration = (await readRegistrations()).find((r) => r.reference === params.reference);
    return registration ? HttpResponse.json({ registration }) : registrationNotFound();
  }),
  http.patch("/api/admin/registrations/:reference", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request.json().catch(() => null)) as { status?: string } | null;
    if (body?.status !== "confirmed" && body?.status !== "cancelled") {
      return HttpResponse.json({ errors: { status: "statusInvalid" } }, { status: 400 });
    }
    await delay(400);
    const all = await readRegistrations();
    const registration = all.find((r) => r.reference === params.reference);
    if (!registration) return registrationNotFound();
    if (!canSetRegistrationStatus(registration.status, body.status)) {
      return HttpResponse.json({ code: "invalid_status" }, { status: 409 });
    }
    registration.status = body.status;
    registration.updatedAt = new Date().toISOString();
    await writeRegistrations(all);
    return HttpResponse.json({ registration });
  }),
];

/*
 * Admin students (T5.7 draft). Built from the registration store, so a status change made on
 * a registration shows in the student's history straight away.
 */
const adminStudentsHandlers = [
  http.get("/api/admin/students", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    return HttpResponse.json({ students: studentsFromRegistrations(await readRegistrations()) });
  }),
  http.get("/api/admin/students/:studentId", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const registrations = await readRegistrations();
    const student = studentsFromRegistrations(registrations).find(
      (s) => s.studentId === params.studentId,
    );
    if (!student) return HttpResponse.json({ code: "student_not_found" }, { status: 404 });
    return HttpResponse.json({
      student,
      enrollments: studentEnrollments(registrations, student.studentId),
    });
  }),
];

/*
 * Admin events (T5.8a draft). Admins and Coordinators create, edit and delete events. The slug
 * is made once on create and kept after edits; soft-deleted events keep their slug reserved.
 */
const EVENT_STORE = "/dev/mock-events";
const eventNotFound = () => HttpResponse.json({ code: "event_not_found" }, { status: 404 });

async function readEvents(): Promise<StoredAdminEvent[]> {
  const response = await fetch(EVENT_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock event store unavailable");
  return ((await response.json()) as { events: StoredAdminEvent[] }).events;
}

async function writeEvents(events: StoredAdminEvent[]) {
  const response = await fetch(EVENT_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ events }),
  });
  if (!response.ok) throw new Error("mock event store unavailable");
}

function publicEvent(event: StoredAdminEvent): AdminEvent {
  const copy = { ...event };
  delete copy.deleted;
  return copy;
}

const adminEventsHandlers = [
  http.get("/api/admin/events", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const events = (await readEvents())
      .filter((e) => !e.deleted)
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .map(publicEvent);
    return HttpResponse.json({ events });
  }),
  http.get("/api/admin/events/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const event = (await readEvents()).find((e) => e.id === params.id && !e.deleted);
    return event ? HttpResponse.json({ event: publicEvent(event) }) : eventNotFound();
  }),
  http.post("/api/admin/events", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EventRequestInput | null;
    const bad = await invalid(eventRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readEvents();
    const input = eventRequestSchema.parse(body);
    const nextId = Math.max(0, ...all.map((e) => Number(e.id.slice(-5)) || 0)) + 1;
    const now = new Date().toISOString();
    const event: StoredAdminEvent = {
      ...input,
      id: `evt-2026-${String(nextId).padStart(5, "0")}`,
      slug: nextEventSlug(
        input.title,
        Number(cambodiaDay(input.startsAt).slice(0, 4)),
        all.map((e) => e.slug),
      ),
      createdAt: now,
      updatedAt: now,
    };
    await writeEvents([...all, event]);
    return HttpResponse.json({ event: publicEvent(event) }, { status: 201 });
  }),
  http.patch("/api/admin/events/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EventRequestInput | null;
    const bad = await invalid(eventRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readEvents();
    const index = all.findIndex((e) => e.id === params.id && !e.deleted);
    if (index === -1) return eventNotFound();
    const event = {
      ...all[index],
      ...eventRequestSchema.parse(body),
      updatedAt: new Date().toISOString(),
    };
    all[index] = event;
    await writeEvents(all);
    return HttpResponse.json({ event: publicEvent(event) });
  }),
  http.delete("/api/admin/events/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(400);
    const all = await readEvents();
    const event = all.find((e) => e.id === params.id && !e.deleted);
    if (!event) return eventNotFound();
    event.deleted = true;
    event.updatedAt = new Date().toISOString();
    await writeEvents(all);
    return ok();
  }),
];

/*
 * Admin inquiries (T5.8b draft). Admins and Coordinators read and close/reopen contact inquiries.
 */
const INQUIRY_STORE = "/dev/mock-inquiries";
const inquiryNotFound = () => HttpResponse.json({ code: "inquiry_not_found" }, { status: 404 });

async function readInquiries(): Promise<AdminInquiry[]> {
  const response = await fetch(INQUIRY_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock inquiry store unavailable");
  return ((await response.json()) as { inquiries: AdminInquiry[] }).inquiries;
}

async function writeInquiries(inquiries: AdminInquiry[]) {
  const response = await fetch(INQUIRY_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ inquiries }),
  });
  if (!response.ok) throw new Error("mock inquiry store unavailable");
}

const adminInquiriesHandlers = [
  http.get("/api/admin/inquiries", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseInquiryFilters(new URL(request.url).searchParams);
    const inquiries = (await readInquiries())
      .filter((i) => matchesInquiryFilters(i, filters))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return HttpResponse.json({ inquiries });
  }),
  http.get("/api/admin/inquiries/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const inquiry = (await readInquiries()).find((i) => i.id === params.id);
    return inquiry ? HttpResponse.json({ inquiry }) : inquiryNotFound();
  }),
  http.patch("/api/admin/inquiries/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request.json().catch(() => null)) as { status?: string } | null;
    const next = body?.status as InquiryStatus;
    if (!INQUIRY_STATUSES.includes(next)) {
      return HttpResponse.json({ errors: { status: "statusInvalid" } }, { status: 400 });
    }
    await delay(350);
    const all = await readInquiries();
    const inquiry = all.find((i) => i.id === params.id);
    if (!inquiry) return inquiryNotFound();
    if (!canSetInquiryStatus(inquiry.status, next)) {
      return HttpResponse.json({ code: "invalid_status" }, { status: 409 });
    }
    const now = new Date().toISOString();
    inquiry.status = next;
    inquiry.updatedAt = now;
    inquiry.closedAt = next === "closed" ? now : null;
    await writeInquiries(all);
    return HttpResponse.json({ inquiry });
  }),
];

/*
 * Admin reports (T5.10 draft). Computed from the shared mock course and registration stores,
 * so status or course changes reflect in reports straight away.
 */
const adminReportsHandlers = [
  http.get("/api/admin/reports", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseReportFilters(new URL(request.url).searchParams);
    const [allCourses, allRegistrations] = await Promise.all([readCourses(), readRegistrations()]);
    return HttpResponse.json(
      buildAdminReport({ courses: allCourses, registrations: allRegistrations, filters }),
    );
  }),
];

/*
 * Admin dashboard (T5.11 draft). Computed from the shared mock course and registration stores,
 * so status or course changes reflect on the dashboard straight away.
 */
const adminDashboardHandlers = [
  http.get("/api/admin/dashboard", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const [allCourses, allRegistrations] = await Promise.all([readCourses(), readRegistrations()]);
    return HttpResponse.json(
      buildAdminDashboard({
        courses: allCourses,
        registrations: allRegistrations,
        now: new Date().toISOString(),
      }),
    );
  }),
];

/*
 * Public content for Home (T2.4b draft): events, trainers and the featured course read the
 * same dev mock stores as the admin screens, so admin edits show on the public site too.
 */
const publicContentHandlers = [
  http.get("/api/events", async () => {
    await delay(250);
    const now = Date.now();
    const events = (await readEvents())
      .filter((e) => !e.deleted)
      .toSorted((a, b) => {
        const aUpcoming = Date.parse(a.startsAt) >= now;
        const bUpcoming = Date.parse(b.startsAt) >= now;
        if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
        return aUpcoming
          ? Date.parse(a.startsAt) - Date.parse(b.startsAt)
          : Date.parse(b.startsAt) - Date.parse(a.startsAt);
      })
      .map(({ slug, title, category, type, startsAt, endsAt, venue, summary, description }) => ({
        slug,
        title,
        category,
        type,
        startsAt,
        endsAt,
        venue,
        summary,
        description,
      }));
    return HttpResponse.json({ events });
  }),
  http.get("/api/trainers", async () => {
    await delay(250);
    const trainers = (await readTrainers())
      .filter((t) => !t.deleted)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, name, category, headline, role, expertise, photoUrl }) => ({
        id,
        name,
        category,
        headline,
        role,
        expertise,
        photoUrl,
      }));
    return HttpResponse.json({ trainers });
  }),
  http.get("/api/courses", async ({ request }) => {
    await delay(250);
    const params = new URL(request.url).searchParams;
    const published = (await readCourses())
      .filter((course) => !course.deleted && course.status === "published")
      .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const featured = params.get("featured") === "true";
    const selected = featured
      ? [published.find((course) => course.code === "AI2602-101") ?? published[0]].filter(
          (course) => course !== undefined,
        )
      : published;
    return HttpResponse.json({
      courses: selected.map(({ code, title }) => ({ code, title })),
    });
  }),
];

// Let the dev-only mock stores reach the Next server; MSW leaves them alone.
const mockStoreHandlers = [
  http.get(TRAINER_STORE, () => passthrough()),
  http.put(TRAINER_STORE, () => passthrough()),
  http.get(`${UPLOAD_STORE}/:key`, () => passthrough()),
  http.put(`${UPLOAD_STORE}/:key`, () => passthrough()),
  http.get(STAFF_STORE, () => passthrough()),
  http.post(STAFF_STORE, () => passthrough()),
  http.delete(STAFF_STORE, () => passthrough()),
  http.get(COURSE_STORE, () => passthrough()),
  http.put(COURSE_STORE, () => passthrough()),
  http.get(REGISTRATION_STORE, () => passthrough()),
  http.put(REGISTRATION_STORE, () => passthrough()),
  http.get(EVENT_STORE, () => passthrough()),
  http.put(EVENT_STORE, () => passthrough()),
  http.get(INQUIRY_STORE, () => passthrough()),
  http.put(INQUIRY_STORE, () => passthrough()),
];

export const handlers = [
  ...mockStoreHandlers,
  ...authHandlers,
  ...adminUsersHandlers,
  ...adminCoursesHandlers,
  ...adminTrainersHandlers,
  ...adminRegistrationsHandlers,
  ...adminStudentsHandlers,
  ...adminEventsHandlers,
  ...adminInquiriesHandlers,
  ...adminReportsHandlers,
  ...adminDashboardHandlers,
  ...publicContentHandlers,
  // Enrollment (T4.6): any valid guest or student succeeds unless a test email or batch
  // asks for an error: @fail.example.com 500, full@example.com course_full,
  // duplicate@example.com already_enrolled. Closed batches return registration_closed.
  http.post("/api/enrollments", async ({ request, cookies }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EnrollmentInput | null;
    const bad = await invalid(enrollmentSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (hasSession(cookies)) {
      const denied = await studentOnly(cookies);
      if (denied) return denied;
    }
    await delay(700);
    if (body.email.endsWith("@fail.example.com")) return ok(500);
    if (body.email === "duplicate@example.com")
      return HttpResponse.json({ code: "already_enrolled" }, { status: 409 });
    if (body.email === "full@example.com")
      return HttpResponse.json({ code: "course_full" }, { status: 409 });
    const course = courses.find((c) => c.code === body.courseCode);
    if (!course) return HttpResponse.json({ code: "course_not_found" }, { status: 404 });
    if (course.status === "closed")
      return HttpResponse.json({ code: "registration_closed" }, { status: 409 });
    const input = enrollmentSchema.parse(body);
    const all = await readRegistrations();
    const next = (ids: string[]) => Math.max(...ids.map((id) => Number(id.split("-")[2]))) + 1;
    const now = new Date().toISOString();
    const registration: AdminRegistration = {
      ...input,
      reference: `ENR-2026-${String(next(all.map((r) => r.reference))).padStart(6, "0")}`,
      studentId: hasSession(cookies)
        ? studentUser(input.email).id
        : (all.find((r) => r.email === input.email)?.studentId ??
          `STU-2026-${String(next(all.map((r) => r.studentId))).padStart(5, "0")}`),
      status: "pending",
      enrolledAt: now,
      updatedAt: now,
      courseTitle: course.title,
      category: course.category,
      startsAt: course.startsAt,
    };
    await writeRegistrations([registration, ...all]);
    const { reference, studentId } = registration;
    return HttpResponse.json({ reference, studentId }, { status: 201 });
  }),
  http.post("/api/inquiries", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as (InquiryInput & { locale?: string }) | null;
    const bad = await invalid(inquirySchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (body.email.trim().endsWith("@fail.example.com")) {
      return HttpResponse.json({ message: "Mock failure" }, { status: 500 });
    }
    await delay(600);
    const input = inquirySchema.parse(body);
    const all = await readInquiries();
    const nextNum = Math.max(0, ...all.map((i) => Number(i.id.slice(-5)) || 0)) + 1;
    const now = new Date().toISOString();
    const id = `INQ-2026-${String(nextNum).padStart(5, "0")}`;
    const inquiry: AdminInquiry = {
      id,
      name: input.name,
      email: input.email,
      phone: input.phone,
      topic: input.topic,
      message: input.message,
      locale: body.locale === "km" ? "km" : "en",
      status: "open",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    await writeInquiries([inquiry, ...all]);
    return HttpResponse.json({ id }, { status: 201 });
  }),
];
