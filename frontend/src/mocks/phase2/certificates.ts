import { http, HttpResponse, delay, type RequestHandler } from "msw";

import type {
  AdminCertificate,
  CertificateCandidate,
  CertificateReport,
  EligibilityReason,
} from "@/features/admin/certificates/api";
import { issueSchema, revokeSchema } from "@/features/admin/certificates/schema";

import { forbidden, hasActiveSession, mockUser, sessionEmail, unauthorized } from "../session";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";

// Certificates (P2.5-06 to P2.5-14 draft). Fake people only. Verification tokens are not mocked:
// no endpoint here may return one.
// shortcut: completed enrollments and eligibility are fixed seeds, not worked out from the
// attendance mocks; link them when the attendance screens need to change who is eligible.
type Completion = CertificateCandidate & { startsAt: string };

const batches = {
  "AI2601-101": {
    courseTitle: "Double Your Productivity With AI",
    startsAt: "2026-12-20T08:30:00+07:00",
    endsAt: "2026-12-20T16:00:00+07:00",
  },
  "AI2602-101": {
    courseTitle: "AI for Research and Reporting",
    startsAt: "2026-12-14T17:30:00+07:00",
    endsAt: "2026-12-18T19:30:00+07:00",
  },
};

function completion(
  number: number,
  studentId: string,
  name: string,
  courseCode: keyof typeof batches,
  attendanceRate: number | null,
  reasons: EligibilityReason[] = [],
): Completion {
  return {
    reference: `ENR-2026-${String(number).padStart(6, "0")}`,
    studentId,
    name,
    courseCode,
    ...batches[courseCode],
    attendanceRate,
    assessment: null,
    eligibility: { eligible: reasons.length === 0, reasons },
  };
}

const completions: Completion[] = [
  completion(36, "STU-2026-00036", "Nhem Dalin", "AI2602-101", 100),
  completion(30, "STU-2026-00030", "Ouk Rotha", "AI2602-101", 100),
  completion(27, "STU-2026-00027", "Seng Pisey", "AI2602-101", 80),
  completion(48, "STU-2026-00005", "TEP Vuthy", "AI2602-101", 0, ["attendance_below_minimum"]),
];

// Who already has a certificate, newest number first. A revoked one leaves no completion behind,
// so it does not show up as ready again.
const holders = [
  { number: 38, holder: completion(41, "STU-2026-00041", "Ly Kimheng", "AI2601-101", 100) },
  { number: 37, holder: completion(42, "STU-2026-00040", "Chan Sreymom", "AI2601-101", 100) },
  { number: 36, holder: completion(43, "STU-2026-00039", "Pich Rathana", "AI2601-101", 100) },
  { number: 35, holder: completion(44, "STU-2026-00038", "Mao Vuthy", "AI2601-101", 100) },
  { number: 31, holder: completion(45, "STU-2026-00037", "Tep Navy", "AI2601-101", 100) },
  { number: 30, holder: completion(46, "STU-2026-00035", "Yim Chantha", "AI2601-101", 100) },
  // The signed-in mock student, so there is an own PDF to download.
  { number: 29, holder: completion(47, "STU-2026-00003", "SOK Malis", "AI2601-101", 100) },
];
const revokedSeed = 31;
completions.push(...holders.filter((h) => h.number !== revokedSeed).map((h) => h.holder));

const admin = { id: "usr-admin", name: "Administrator" };

const certificateNumber = (year: string, sequence: number) =>
  `CERT-${year}-${String(sequence).padStart(5, "0")}`;

function certificateFor(source: Completion, number: string, issuedAt: string): AdminCertificate {
  const { reference, studentId, name, courseCode, courseTitle, startsAt, endsAt } = source;
  return {
    number,
    status: "valid",
    reference,
    studentId,
    studentName: name,
    courseCode,
    courseTitle,
    startsAt,
    endsAt,
    issuedAt,
    issuedBy: admin,
    revokedAt: null,
    revokedBy: null,
    revokeReason: null,
  };
}

const seedCertificates = holders.map(({ number, holder }): AdminCertificate => {
  const certificate = certificateFor(
    holder,
    certificateNumber("2026", number),
    "2026-12-21T03:00:00.000Z",
  );
  return number === revokedSeed
    ? {
        ...certificate,
        status: "revoked",
        revokedAt: "2026-12-22T02:00:00.000Z",
        revokedBy: admin,
        revokeReason: "Name was spelled wrongly",
      }
    : certificate;
});

const certificateStore = mockStore("certificates", seedCertificates);

// December QR scans and number searches, for the report.
const lookups = Array.from({ length: 121 }, (_, i) => ({
  day: `2026-12-${String((i % 22) + 1).padStart(2, "0")}`,
  by: i < 112 ? "token" : "number",
}));

/** Calendar day in Asia/Phnom_Penh (UTC+7, no daylight saving). */
const day = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);

const isDate = (value: string | null) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

function period(params: URLSearchParams) {
  const from = isDate(params.get("from")) ? params.get("from")! : "";
  const to = isDate(params.get("to")) ? params.get("to")! : "";
  return (date: string) => (!from || date >= from) && (!to || date <= to);
}

const matches = (needle: string | null, ...values: string[]) =>
  !needle?.trim() || values.join(" ").toLowerCase().includes(needle.trim().toLowerCase());

const hasValid = (certificates: AdminCertificate[], reference: string) =>
  certificates.some((c) => c.reference === reference && c.status === "valid");

/** A one-page PDF with a few lines of ASCII text. */
function pdf(lines: string[]) {
  const text = lines
    .map((line) => `(${line.replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, "\\$&")}) Tj T*`)
    .join(" ");
  const stream = `BT /F1 18 Tf 28 TL 60 760 Td ${text} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, "0");
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${offset} 00000 n \n`).join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return body;
}

export const certificatesHandlers: RequestHandler[] = [
  http.get("/api/admin/certificates/candidates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const certificates = await certificateStore.read();
    const eligible = params.get("eligible");
    const found = completions
      .filter(
        (c) =>
          !hasValid(certificates, c.reference) &&
          matches(params.get("q"), c.name, c.studentId, c.reference) &&
          (!params.get("course") || c.courseCode === params.get("course")) &&
          (eligible !== "true" || c.eligibility.eligible) &&
          (eligible !== "false" || !c.eligibility.eligible),
      )
      .sort((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))
      // The candidate shape has no start date.
      .map((c): CertificateCandidate => ({ ...c, startsAt: undefined }) as CertificateCandidate);
    const { items, ...page } = pageOf(found, params);
    return HttpResponse.json({ candidates: items, ...page });
  }),

  http.post("/api/admin/certificates", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "certificates.manage");
    if (me instanceof Response) return me;
    const parsed = issueSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success || new Set(parsed.data.references).size !== parsed.data.references.length)
      return fieldErrors({ references: "referencesInvalid" });
    const { references } = parsed.data;
    const certificates = await certificateStore.read();
    const issued = references.filter((reference) => hasValid(certificates, reference));
    if (issued.length) return problem(409, "already_issued", { references: issued });
    const sources = references.map((r) => completions.find((c) => c.reference === r));
    const notEligible = references.filter((_, i) => !sources[i]?.eligibility.eligible);
    if (notEligible.length) return problem(409, "not_eligible", { references: notEligible });

    const now = new Date().toISOString();
    const year = day(now).slice(0, 4);
    // Nothing is ever deleted, so the highest number of the year is never handed out again.
    const last = Math.max(
      0,
      ...certificates
        .filter((c) => c.number.startsWith(`CERT-${year}-`))
        .map((c) => Number(c.number.slice(10))),
    );
    const created = sources.map((source, i) => ({
      ...certificateFor(source!, certificateNumber(year, last + i + 1), now),
      issuedBy: person(me),
    }));
    await certificateStore.write([...certificates, ...created]);
    for (const certificate of created) {
      await recordAudit(me, {
        action: "certificate.issued",
        objectType: "certificate",
        objectId: certificate.number,
        changes: [{ field: "status", from: null, to: "valid" }],
      });
    }
    return HttpResponse.json({ certificates: created }, { status: 201 });
  }),

  http.get("/api/admin/certificates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const inPeriod = period(params);
    const status = params.get("status");
    const found = (await certificateStore.read())
      .filter(
        (c) =>
          matches(params.get("q"), c.number, c.studentId, c.reference, c.studentName) &&
          (!params.get("course") || c.courseCode === params.get("course")) &&
          inPeriod(day(c.issuedAt)),
      )
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number));
    const statusCounts = {
      valid: found.filter((c) => c.status === "valid").length,
      revoked: found.filter((c) => c.status === "revoked").length,
    };
    const wanted = status === "valid" || status === "revoked" ? status : null;
    const { items, ...page } = pageOf(
      found.filter((c) => !wanted || c.status === wanted),
      params,
    );
    return HttpResponse.json({ certificates: items, ...page, statusCounts });
  }),

  http.post("/api/admin/certificates/:number/revoke", async ({ cookies, request, params }) => {
    const me = await requirePermission(cookies, "certificates.manage");
    if (me instanceof Response) return me;
    const parsed = revokeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return fieldErrors({
        reason:
          parsed.error.issues[0]?.message === "reasonTooLong" ? "reasonTooLong" : "reasonRequired",
      });
    const certificates = await certificateStore.read();
    const found = certificates.find((c) => c.number === params.number);
    if (!found) return problem(404, "certificate_not_found");
    if (found.status === "revoked") return problem(409, "invalid_status");
    const certificate: AdminCertificate = {
      ...found,
      status: "revoked",
      revokedAt: new Date().toISOString(),
      revokedBy: person(me),
      revokeReason: parsed.data.reason,
    };
    await certificateStore.write(certificates.map((c) => (c === found ? certificate : c)));
    await recordAudit(me, {
      action: "certificate.revoked",
      objectType: "certificate",
      objectId: certificate.number,
      changes: [{ field: "status", from: "valid", to: "revoked" }],
      reason: parsed.data.reason,
    });
    return HttpResponse.json({ certificate });
  }),

  http.get("/api/certificates/:number/pdf", async ({ cookies, params }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (me.role !== "student" && me.role !== "coordinator" && me.role !== "admin")
      return forbidden();
    const found = (await certificateStore.read()).find((c) => c.number === params.number);
    if (!found || (me.role === "student" && found.studentId !== me.id))
      return problem(404, "certificate_not_found");
    // Staff may still open a revoked certificate, marked as such; the student may not.
    const revoked = found.status === "revoked";
    if (revoked && me.role === "student") return problem(409, "certificate_revoked");
    const body = pdf([
      "SAMPLE CERTIFICATE (mock data)",
      ...(revoked ? ["REVOKED"] : []),
      found.number,
      found.studentName,
      `${found.courseCode} ${found.courseTitle}`,
      `${day(found.startsAt)} to ${day(found.endsAt)}`,
      `Issued ${day(found.issuedAt)}`,
    ]);
    return new HttpResponse(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${found.number}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }),

  http.get("/api/admin/reports/certificates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const inPeriod = period(params);
    const category = params.get("category");
    const validCategory = ["AI", "LAW", "TAX", "HR", "IT", "BUS"].includes(category ?? "")
      ? category
      : null;
    const length = params.get("groupBy") === "day" ? 10 : 7;
    const report: CertificateReport = {
      summary: { issued: 0, revoked: 0, lookupsByToken: 0, lookupsByNumber: 0 },
      byPeriod: [],
      byCourse: [],
    };
    const count = (certificate: AdminCertificate, field: "issued" | "revoked", at: string) => {
      if (!inPeriod(day(at))) return;
      const name = day(at).slice(0, length);
      let row = report.byPeriod.find((r) => r.period === name);
      if (!row) report.byPeriod.push((row = { period: name, issued: 0, revoked: 0 }));
      const { courseCode, courseTitle } = certificate;
      let course = report.byCourse.find((r) => r.courseCode === courseCode);
      if (!course) {
        const code = courseCode.match(/^[A-Z]+/)![0];
        course = { courseCode, courseTitle, category: code, issued: 0, revoked: 0 };
        report.byCourse.push(course);
      }
      report.summary[field]++;
      row[field]++;
      course[field]++;
    };
    for (const certificate of await certificateStore.read()) {
      if (validCategory && !certificate.courseCode.startsWith(validCategory)) continue;
      count(certificate, "issued", certificate.issuedAt);
      if (certificate.revokedAt) count(certificate, "revoked", certificate.revokedAt);
    }
    report.byPeriod.sort((a, b) => a.period.localeCompare(b.period));
    for (const lookup of lookups) {
      if (!inPeriod(lookup.day)) continue;
      report.summary[lookup.by === "token" ? "lookupsByToken" : "lookupsByNumber"]++;
    }
    return HttpResponse.json(report);
  }),
];
