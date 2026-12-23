import { apiFetch, getMe, ApiError } from "@/lib/api/client";
import { fetchAllPages, queryString, type AssessmentResult, type Person } from "@/lib/api/phase2";

// Types as in docs/api-contract.md, "Phase 2 certificates endpoints".
export type CertificateStatus = "valid" | "revoked";

export type AdminCertificate = {
  number: string;
  status: CertificateStatus;
  reference: string;
  studentId: string;
  studentName: string;
  courseCode: string;
  courseTitle: string;
  startsAt: string;
  endsAt: string;
  issuedAt: string;
  issuedBy: Person;
  revokedAt: string | null;
  revokedBy: Person | null;
  revokeReason: string | null;
};

export type EligibilityReason =
  | "batch_not_completed"
  | "no_sessions"
  | "attendance_unmarked"
  | "attendance_below_minimum"
  | "assessment_missing"
  | "assessment_failed";

export type CertificateCandidate = {
  reference: string;
  studentId: string;
  name: string;
  courseCode: string;
  courseTitle: string;
  endsAt: string;
  attendanceRate: number | null;
  assessment: AssessmentResult | null;
  eligibility: { eligible: boolean; reasons: EligibilityReason[] };
};

export type CertificateReport = {
  summary: { issued: number; revoked: number; lookupsByToken: number; lookupsByNumber: number };
  byPeriod: { period: string; issued: number; revoked: number }[];
  byCourse: {
    courseCode: string;
    courseTitle: string;
    category: string;
    issued: number;
    revoked: number;
  }[];
};

export const getCertificates = () =>
  fetchAllPages<AdminCertificate>("/admin/certificates", "certificates");

export const getCandidates = () =>
  fetchAllPages<CertificateCandidate>("/admin/certificates/candidates", "candidates", {
    eligible: "true",
  });

export const getCertificateReport = (
  filters: { from?: string; to?: string; category?: string; groupBy?: string } = {},
) => apiFetch<CertificateReport>(`/admin/reports/certificates${queryString(filters)}`);

export const issueCertificates = (references: string[]) =>
  apiFetch<{ certificates: AdminCertificate[] }>("/admin/certificates", {
    method: "POST",
    body: JSON.stringify({ references }),
  });

export const revokeCertificate = (number: string, reason: string) =>
  apiFetch<{ certificate: AdminCertificate }>(
    `/admin/certificates/${encodeURIComponent(number)}/revoke`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );

// apiFetch only reads JSON, so the file is fetched here.
export async function getCertificatePdf(number: string) {
  const send = () =>
    fetch(`/api/certificates/${encodeURIComponent(number)}/pdf`, { credentials: "include" });
  let response = await send();
  if (response.status === 401) {
    await getMe(); // renews the session, or goes to the sign-in page
    response = await send();
  }
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.blob();
}
