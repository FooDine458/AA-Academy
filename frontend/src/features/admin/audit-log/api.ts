import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, queryString, type AuditEntry } from "@/lib/api/phase2";

export const getAuditPage = (page: number, pageSize: number) =>
  apiFetch<{ entries: AuditEntry[]; total: number }>(
    `/admin/audit-log${queryString({ page, pageSize })}`,
  );

/** The whole log, for the export. */
export const getAuditLog = () => fetchAllPages<AuditEntry>("/admin/audit-log", "entries");
