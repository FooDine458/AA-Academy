import { delay, http, HttpResponse, passthrough } from "msw";
import type { ZodType } from "zod";

import {
  otpSchema,
  profileInputSchema,
  type OtpInput,
  type ProfileInput,
} from "@/features/account/schema";
import { createStaffSchema, type CreateStaffInput } from "@/features/admin/users/schema";
import { loginSchema, registerRequestSchema } from "@/features/auth/schema";
import { courses } from "@/features/catalog/data";
import { inquirySchema } from "@/features/contact/schema";
import { enrollmentSchema, type EnrollmentInput } from "@/features/enrollment/schema";
import type { StudentEnrollment } from "@/lib/api/client";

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
 * admin@example.com gets the admin role; coordinator@example.com gets the coordinator role.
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
  id: "STU-2026-00042",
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
    reference: "ENR-2026-000123",
    courseCode: "AI2604-101",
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
    reference: "ENR-2026-000098",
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
    reference: "ENR-2026-000071",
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
    reference: "ENR-2026-000040",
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
    if (!hasSession(cookies)) return unauthorized();
    const email = sessionEmail(cookies);
    await delay(250);
    if (email === "profilefail@example.com") return ok(500);
    return HttpResponse.json({ profile: currentProfile(email) });
  }),
  http.patch("/api/me/profile", async ({ request, cookies }) => {
    if (!hasSession(cookies)) return unauthorized();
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
    if (!hasSession(cookies)) return unauthorized();
    await delay(300);
    const email = sessionEmail(cookies);
    if (email === "profilefail@example.com") return ok(500);
    if (email === "empty@example.com") return HttpResponse.json({ enrollments: [] });
    return HttpResponse.json({ enrollments: mockEnrollments });
  }),
  // T4.9: 6-digit email OTP (D6). Any email gets a code; "000000" is wrong, "111111" expired,
  // "999999" too many tries; "123456" links 2 guest enrollments (0 for empty@example.com).
  // rate@example.com gets 429 too_many_requests and linkfail@example.com a 500.
  http.post("/api/me/link-enrollments/request", async ({ cookies }) => {
    if (!hasSession(cookies)) return unauthorized();
    await delay(600);
    const email = sessionEmail(cookies);
    if (email === "linkfail@example.com") return ok(500);
    if (email === "rate@example.com")
      return HttpResponse.json({ code: "too_many_requests" }, { status: 429 });
    return HttpResponse.json({ sentTo: email, expiresInSeconds: 600 });
  }),
  http.post("/api/me/link-enrollments/confirm", async ({ request, cookies }) => {
    if (!hasSession(cookies)) return unauthorized();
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

// Admin staff accounts (T5.2): Admin only; Coordinators and students get 403.
const adminUsersHandlers = [
  http.get("/api/admin/users", async ({ cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    if ((await mockUser(sessionEmail(cookies))).role !== "admin")
      return HttpResponse.json({ code: "forbidden" }, { status: 403 });
    await delay(300);
    const accounts = await fetchStaffAccounts();
    return HttpResponse.json({ users: accounts.map(publicStaffUser) });
  }),
  http.post("/api/admin/users", async ({ request, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    if ((await mockUser(sessionEmail(cookies))).role !== "admin")
      return HttpResponse.json({ code: "forbidden" }, { status: 403 });
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as CreateStaffInput | null;
    const bad = await invalid(createStaffSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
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
    if (me.role !== "admin") return HttpResponse.json({ code: "forbidden" }, { status: 403 });
    const id = String(params.id);
    if (id === me.id) return HttpResponse.json({ code: "cannot_delete_self" }, { status: 409 });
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

// Let the dev-only mock staff store reach the Next server; MSW leaves it alone.
const mockStoreHandlers = [
  http.get(STAFF_STORE, () => passthrough()),
  http.post(STAFF_STORE, () => passthrough()),
  http.delete(STAFF_STORE, () => passthrough()),
];

export const handlers = [
  ...mockStoreHandlers,
  ...authHandlers,
  ...adminUsersHandlers,
  // Enrollment (T4.6): any valid guest or student succeeds unless a test email or batch
  // asks for an error: @fail.example.com 500, full@example.com course_full,
  // duplicate@example.com already_enrolled. Closed batches return registration_closed.
  http.post("/api/enrollments", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EnrollmentInput | null;
    const bad = await invalid(enrollmentSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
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
    return HttpResponse.json(
      { reference: "ENR-2026-000123", studentId: "STU-2026-00042" },
      { status: 201 },
    );
  }),
  http.post("/api/inquiries", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string } | null;
    const bad = await invalid(inquirySchema, request);
    if (bad) return bad;
    if (body?.email?.trim().endsWith("@fail.example.com")) {
      return HttpResponse.json({ message: "Mock failure" }, { status: 500 });
    }
    await delay(600);
    return HttpResponse.json({ id: "INQ-MOCK-0001" }, { status: 201 });
  }),
];
