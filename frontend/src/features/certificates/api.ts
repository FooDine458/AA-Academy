import { apiFetch } from "@/lib/api/client";

// The public check (P2.5-10 draft in docs/api-contract.md). By number the API leaves out the
// name, course code and dates, because numbers can be guessed.
export type VerifiedCertificate = {
  status: "valid" | "revoked";
  courseTitle: string;
  issuedAt: string;
  studentName?: string;
  courseCode?: string;
  startsAt?: string;
  endsAt?: string;
  revokedAt?: string | null;
};

export type Lookup = { token: string } | { number: string };

export const verifyCertificate = (lookup: Lookup) =>
  apiFetch<{ certificate: VerifiedCertificate }>(
    "token" in lookup
      ? `/verify/${encodeURIComponent(lookup.token)}`
      : `/verify/number/${encodeURIComponent(lookup.number)}`,
    // A revocation must show at once.
    { cache: "no-store" },
  );
