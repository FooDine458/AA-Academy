import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  AdminCertificate,
  CertificateCandidate,
  CertificateReport,
} from "@/features/admin/certificates/api";

import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const eligible = "ENR-2026-000036";
const notEligible = "ENR-2026-000048";
const issue = (references: string[], as: "admin" | "coordinator" = "admin") =>
  callApi<{ certificates: AdminCertificate[]; code?: string; references?: string[] }>(
    as,
    "POST",
    "/admin/certificates",
    { references },
  );
const revoke = (number: string, reason = "Wrong name") =>
  callApi<{ certificate: AdminCertificate; code?: string; errors?: object }>(
    "admin",
    "POST",
    `/admin/certificates/${number}/revoke`,
    { reason },
  );
const candidates = async () =>
  (
    await callApi<{ candidates: CertificateCandidate[] }>(
      "admin",
      "GET",
      "/admin/certificates/candidates",
    )
  ).body.candidates.map((c) => c.reference);

describe("certificate mocks", () => {
  it.each([
    [null, 401, 401, 401],
    ["student", 403, 403, 404],
    ["trainer", 403, 403, 403],
    ["finance", 403, 403, 403],
    ["coordinator", 200, 403, 200],
  ] as const)("limits %s", async (role, read, write, file) => {
    for (const path of ["/admin/certificates", "/admin/certificates/candidates"])
      expect((await callApi(role, "GET", path)).status).toBe(read);
    expect((await callApi(role, "GET", "/admin/reports/certificates")).status).toBe(read);
    const body = { references: [eligible] };
    expect((await callApi(role, "POST", "/admin/certificates", body)).status).toBe(write);
    const revokePath = "/admin/certificates/CERT-2026-00029/revoke";
    expect((await callApi(role, "POST", revokePath, { reason: "x" })).status).toBe(write);
    // CERT-2026-00038 belongs to another student than the signed-in one.
    expect((await callApi(role, "GET", "/certificates/CERT-2026-00038/pdf")).status).toBe(file);
  });

  it("gives a student their own PDF", async () => {
    expect((await callApi("student", "GET", "/certificates/CERT-2026-00029/pdf")).status).toBe(200);
  });

  it("refuses a student their revoked PDF", async () => {
    await revoke("CERT-2026-00029");
    expect((await callApi("student", "GET", "/certificates/CERT-2026-00029/pdf")).status).toBe(409);
  });

  it("seeds three ready people and the next number after 38", async () => {
    const ready = await callApi<{ total: number }>(
      "admin",
      "GET",
      "/admin/certificates/candidates?eligible=true",
    );
    expect(ready.body.total).toBe(3);
    expect((await issue([eligible])).body.certificates[0].number).toBe("CERT-2026-00039");
  });

  it("issues once, all or none, with the next number", async () => {
    expect((await issue([eligible, notEligible])).body).toMatchObject({
      code: "not_eligible",
      references: [notEligible],
    });
    expect((await issue([])).status).toBe(400);
    expect((await issue([eligible, eligible])).status).toBe(400);
    const done = await issue([eligible]);
    expect(done.status).toBe(201);
    expect(done.body.certificates[0].number).toMatch(/^CERT-\d{4}-\d{5}$/);
    expect(JSON.stringify(done.body)).not.toMatch(/token|email|phone/i);
    expect((await issue([eligible])).body.code).toBe("already_issued");
    expect(await candidates()).not.toContain(eligible);
    expect((await auditStore.read())[0]).toMatchObject({ action: "certificate.issued" });
  });

  it("revokes for good and never reuses a number", async () => {
    const [first] = (await issue([eligible])).body.certificates;
    expect((await revoke(first.number, "  ")).body.errors).toEqual({ reason: "reasonRequired" });
    expect((await revoke(first.number, "x".repeat(501))).body.errors).toEqual({
      reason: "reasonTooLong",
    });
    expect((await revoke("CERT-2026-99999")).status).toBe(404);
    expect((await revoke(first.number)).body.certificate.status).toBe("revoked");
    expect((await revoke(first.number)).body.code).toBe("invalid_status");
    // Staff keep the file; the student test below is refused.
    expect((await callApi("admin", "GET", `/certificates/${first.number}/pdf`)).status).toBe(200);
    expect(await candidates()).toContain(eligible);
    const [second] = (await issue([eligible])).body.certificates;
    expect(second.number > first.number).toBe(true);
  });

  it("filters the list and reports by period", async () => {
    const list = await callApi<{ total: number; statusCounts: object }>(
      "admin",
      "GET",
      "/admin/certificates?status=revoked&from=2026-12-21&to=2026-12-21",
    );
    expect(list.body).toMatchObject({ total: 1, statusCounts: { valid: 6, revoked: 1 } });
    const report = await callApi<CertificateReport>(
      "admin",
      "GET",
      "/admin/reports/certificates?from=2026-12-01&to=2026-12-31",
    );
    expect(report.body.summary).toEqual({
      issued: 7,
      revoked: 1,
      lookupsByToken: 112,
      lookupsByNumber: 9,
    });
  });
});
