import { delay, http, HttpResponse } from "msw";
import type { ZodType } from "zod";

import { loginSchema, registerRequestSchema } from "@/features/auth/schema";
import { courses } from "@/features/catalog/data";
import { inquirySchema } from "@/features/contact/schema";
import { enrollmentSchema, type EnrollmentInput } from "@/features/enrollment/schema";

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
 * admin@example.com gets the admin role.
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

const mockUser = (email: string) => ({
  id: "STU-2026-00042",
  name: "SOK Malis",
  email,
  role: email === "admin@example.com" ? "admin" : "student",
});

// Saved profile for enrolled students (T4.7 GET /api/me/profile); fake data only.
const mockProfile = (email: string) => ({
  name: mockUser(email).name,
  email,
  phone: "012-000-042",
  organization: "Example Co., Ltd",
  position: "Operations Manager",
});

/*
 * Auth mocks (T4.3). Login: password "password123" works for any email, except
 * unverified@example.com (403 email_not_verified) and locked@example.com (429).
 * Verify and reset: token "expired" fails. Any email @fail.example.com gives a 500.
 * Register, resend and forgot always answer the same way, so they reveal no accounts.
 */
const authHandlers = [
  http.get("/api/auth/me", ({ cookies }) =>
    cookies.aa_access && cookies.aa_refresh
      ? HttpResponse.json({ user: mockUser(decodeURIComponent(cookies.aa_refresh)) })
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
  http.get("/api/me/profile", ({ cookies }) =>
    cookies.aa_access && cookies.aa_refresh
      ? HttpResponse.json({
          profile: mockProfile(decodeURIComponent(cookies.aa_refresh)),
        })
      : HttpResponse.json({ code: "unauthorized" }, { status: 401 }),
  ),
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
    if (body?.password !== "password123")
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    if (body.email === "unverified@example.com")
      return HttpResponse.json({ code: "email_not_verified" }, { status: 403 });
    return HttpResponse.json(
      { user: mockUser(body.email!) },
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

export const handlers = [
  ...authHandlers,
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
      { reference: "ENR-2026-000123", studentId: "STU-2026-000042" },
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
