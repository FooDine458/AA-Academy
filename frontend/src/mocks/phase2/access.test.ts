import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffRole } from "@/lib/auth/permissions";

import { phase2Handlers } from "./index";
import { callApi, stubStores } from "./test-api";

// P2.6-03: who may call each Phase 2 endpoint, written from "Phase 2 permissions" in
// PLAN-PHASES-2-4.md and not from the code. A new endpoint fails the last test until it is listed.
type Caller = StaffRole | "student";
const CALLERS: Caller[] = ["student", "trainer", "coordinator", "finance", "admin"];

const student: Caller[] = ["student"];
const admin: Caller[] = ["admin"];
const operations: Caller[] = ["coordinator", "admin"];
const trainer: Caller[] = ["trainer"];
const marking: Caller[] = ["trainer", "coordinator", "admin"];
const financeRead: Caller[] = ["finance", "admin"];
const financeOnly: Caller[] = ["finance"];

const rules: [endpoint: string, allowed: Caller[]][] = [
  ["GET /api/me/certificates", student],
  ["GET /api/me/learning", student],
  ["GET /api/me/learning/certificates", student],
  ["GET /api/me/online-courses", student],
  ["GET /api/me/online-courses/:code", student],
  ["GET /api/me/online-courses/:code/lessons/:id", student],
  ["PUT /api/me/online-courses/:code/lessons/:id/progress", student],
  ["GET /api/me/online-courses/:code/lessons/:id/files/:fileId", student],
  ["GET /api/me/online-courses/:code/quizzes/:id", student],
  ["POST /api/me/online-courses/:code/quizzes/:id/attempts", student],
  ["PUT /api/me/online-courses/:code/quizzes/:id/attempts/:attemptId", student],
  ["POST /api/me/online-courses/:code/quizzes/:id/attempts/:attemptId/submit", student],
  ["POST /api/me/online-courses/:code/order", student],
  ["POST /api/me/learning-pass/order", student],
  ["GET /api/me/membership", student],
  ["POST /api/me/membership", student],
  ["POST /api/me/membership/renew", student],
  ["POST /api/me/membership/cancel", student],
  ["GET /api/me/payments", student],

  // A trainer's own list. The others open a batch from the admin pages.
  ["GET /api/trainer/batches", trainer],
  ["GET /api/trainer/batches/:id", trainer],
  ["GET /api/admin/batches/:id/sessions/:sessionId/attendance", marking],
  ["PATCH /api/admin/batches/:id/sessions/:sessionId/attendance", marking],
  ["GET /api/admin/batches/:id/assessments", marking],
  ["PATCH /api/admin/batches/:id/assessments", marking],

  ["GET /api/admin/batches", operations],
  ["GET /api/admin/batches/:id", operations],
  ["PATCH /api/admin/batches/:id", operations],
  ["POST /api/admin/batches/:id/status", operations],
  ["PUT /api/admin/batches/:id/trainers", operations],
  ["POST /api/admin/batches/:id/sessions/generate", operations],
  ["POST /api/admin/batches/:id/sessions", operations],
  ["PATCH /api/admin/batches/:id/sessions/:sessionId", operations],
  ["DELETE /api/admin/batches/:id/sessions/:sessionId", operations],
  ["GET /api/admin/batches/:id/attendance", operations],
  ["GET /api/admin/reports/attendance", operations],
  ["POST /api/admin/registrations/:reference/move", operations],

  ["GET /api/admin/payments", financeRead],
  ["GET /api/admin/payments/:id", financeRead],
  ["POST /api/admin/payments/:id/verify", financeOnly],
  ["POST /api/admin/payments/:id/refunds", financeOnly],
  ["GET /api/admin/reconciliations", financeRead],
  ["POST /api/admin/reconciliations", financeOnly],
  ["GET /api/admin/reconciliations/:id", financeRead],
  ["POST /api/admin/reconciliations/:id/mismatches/:mismatchId/resolve", financeOnly],
  ["GET /api/admin/reports/finance", financeRead],

  ["GET /api/admin/certificates", operations],
  ["GET /api/admin/certificates/candidates", operations],
  ["GET /api/admin/reports/certificates", operations],
  ["POST /api/admin/certificates", admin],
  ["POST /api/admin/certificates/:number/revoke", admin],

  // A trainer's own courses only: studio.test.ts.
  ["GET /api/admin/online-courses", marking],
  ["GET /api/admin/online-courses/:code", marking],
  ["PUT /api/admin/online-courses/:code/draft", marking],
  ["PUT /api/admin/online-courses/:code/sale", admin],
  ["POST /api/admin/online-courses/:code/submit", marking],
  ["POST /api/admin/online-courses/:code/videos", marking],
  ["POST /api/admin/online-courses/:code/files", marking],
  ["GET /api/admin/online-courses/:code/files/:fileId", marking],
  ["GET /api/admin/online-courses/:code/results", marking],
  ["POST /api/admin/online-courses/:code/review", operations],
  ["GET /api/admin/course-access", admin],
  ["POST /api/admin/course-access", admin],
  ["POST /api/admin/course-access/:id/extend", admin],
  ["POST /api/admin/course-access/:id/remove", admin],

  ["GET /api/admin/memberships", admin],
  ["GET /api/admin/reports/memberships", admin],
  ["POST /api/admin/memberships/:id/extend", admin],
  ["POST /api/admin/memberships/:id/cancel", admin],
  ["POST /api/admin/memberships/:id/resume", admin],
  ["POST /api/admin/memberships/:id/reminder", admin],
  ["GET /api/admin/promotions", admin],
  ["GET /api/admin/promotions/:id", admin],
  ["POST /api/admin/promotions/simulate", admin],
  ["POST /api/admin/promotions", admin],
  ["PATCH /api/admin/promotions/:id", admin],
  ["DELETE /api/admin/promotions/:id", admin],
  ["GET /api/admin/promo-codes", admin],
  ["POST /api/admin/promo-codes/check", admin],
  ["POST /api/admin/promo-codes", admin],
  ["POST /api/admin/promo-codes/:code/:action", admin],
  ["GET /api/admin/group-registrations", admin],
  ["GET /api/admin/group-registrations/:id", admin],
  ["POST /api/admin/group-registrations/:id/reject", admin],
  ["GET /api/admin/trainer-accounts", admin],
  ["POST /api/admin/trainers/:id/invitation", admin],
  ["GET /api/admin/settings", admin],
  ["PATCH /api/admin/settings", admin],
  ["GET /api/admin/membership-plan", admin],
  ["POST /api/admin/membership-plan/prices", admin],
  ["GET /api/admin/audit-log", admin],
];

const elsewhere = [
  // Open to visitors. A pay link and a certificate link work only with their random token.
  "GET /api/courses",
  "GET /api/courses/:code",
  "GET /api/membership/plan",
  "POST /api/pricing/quote",
  "POST /api/group-registrations",
  "GET /api/pay/:payToken",
  "POST /api/payments",
  "POST /api/payments/transfer",
  "POST /api/uploads/payment-proof",
  "GET /api/verify/:token",
  "GET /api/verify/number/:number",
  "POST /api/auth/accept-invitation",
  // Files: the owner or staff. Someone else's address is refused in payments.test.ts and certificates.test.ts.
  "GET /api/payments/:id/documents/:documentId",
  "GET /api/certificates/:number/pdf",
];

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const call = async (as: Caller | null, endpoint: string) => {
  const [method, path] = endpoint.split(" ") as [string, string];
  const url = path.replace(/^\/api/, "").replace(/:\w+/g, "unknown");
  return (await callApi(as, method, url, method === "GET" ? undefined : {})).status;
};

describe("access to the Phase 2 endpoints", () => {
  it.each(rules)("%s", async (endpoint, allowed) => {
    expect(await call(null, endpoint), "signed out").toBe(401);
    const answers = await Promise.all(
      CALLERS.map(async (caller) => [caller, await call(caller, endpoint)] as const),
    );
    for (const [caller, status] of answers) {
      if (allowed.includes(caller)) expect([401, 403], caller).not.toContain(status);
      else expect(status, caller).toBe(403);
    }
  });

  it("lists every endpoint", () => {
    const all = phase2Handlers
      .map(({ info }) => ("path" in info ? `${String(info.method)} ${String(info.path)}` : ""))
      .filter((header) => header.includes(" /api/"));
    expect(all.filter((e) => !elsewhere.includes(e) && !rules.some(([r]) => r === e))).toEqual([]);
  });
});
