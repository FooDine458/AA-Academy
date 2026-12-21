"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { ADMIN_BTN_OUTLINE, ADMIN_PANEL, AdminPageHeader, AdminStatCard } from "@/features/admin/components/AdminPage";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { setQuery } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminStudents, type AdminStudent } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type LoadState =
  | { attempt: number; status: "error" }
  | { attempt: number; status: "ready"; students: AdminStudent[] };

const columnHelper = adminTable.createAppColumnHelper<AdminStudent>();

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// T5.7: students list for Admins and Coordinators (GET /api/admin/students).
export function StudentsScreen() {
  const t = useTranslations("Admin");
  const tStu = useTranslations("Admin.students");
  const searchParams = useSearchParams();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const state = loaded?.attempt === attempt ? loaded : { status: "loading" as const };

  useEffect(() => {
    let active = true;
    getAdminStudents().then(
      ({ students }) => {
        if (active) setLoaded({ attempt, status: "ready", students });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (active && errorStatus(e) !== 401) setLoaded({ attempt, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const students = useMemo(
    () => (loaded?.attempt === attempt && loaded.status === "ready" ? loaded.students : []),
    [loaded, attempt],
  );
  const stats = useMemo(
    () => ({
      total: students.length,
      withEnrollments: students.filter((s) => s.enrollmentCount > 0).length,
      enrollments: students.reduce((sum, s) => sum + s.enrollmentCount, 0),
      organizations: new Set(students.map((s) => s.organization.trim()).filter(Boolean)).size,
    }),
    [students],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        // Name, student ID and email in one column so the table search finds any of them.
        columnHelper.accessor((s) => `${s.name} ${s.email} ${s.studentId}`, {
          id: "student",
          header: tStu("columns.student"),
          cell: ({ row }) => (
            <div className="flex min-w-52 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f0eee9] text-[10px] font-bold text-[#6f6c66]"
              >
                {initials(row.original.name)}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-admin-ink">{row.original.name}</p>
                <p className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-admin-muted">
                  {row.original.studentId}
                </p>
              </div>
            </div>
          ),
        }),
        columnHelper.accessor("organization", {
          header: tStu("columns.organization"),
          enableGlobalFilter: false,
          cell: (info) =>
            info.getValue() || <span className="text-admin-muted">—</span>,
        }),
        columnHelper.accessor("enrollmentCount", {
          header: tStu("columns.enrollments"),
          enableGlobalFilter: false,
          cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor("lastEnrolledAt", {
          header: tStu("columns.lastEnrolledAt"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap text-admin-muted">
              {formatCourseDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tStu("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/students/${encodeURIComponent(row.original.studentId)}`}
              aria-label={tStu("openLabel", { name: row.original.name })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tStu("open")}
            </NextLink>
          ),
        }),
      ]),
    [tStu],
  );

  const csvColumns = useMemo<CsvColumn<AdminStudent>[]>(
    () => [
      { header: tStu("columns.studentId"), value: (s) => s.studentId },
      { header: tStu("csv.name"), value: (s) => s.name },
      { header: tStu("csv.email"), value: (s) => s.email },
      { header: tStu("csv.phone"), value: (s) => s.phone },
      { header: tStu("columns.organization"), value: (s) => s.organization },
      { header: tStu("csv.position"), value: (s) => s.position },
      { header: tStu("csv.createdAt"), value: (s) => formatCourseDate(s.createdAt) },
      { header: tStu("columns.lastEnrolledAt"), value: (s) => formatCourseDate(s.lastEnrolledAt) },
      { header: tStu("columns.enrollments"), value: (s) => s.enrollmentCount },
    ],
    [tStu],
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("nav.students")} subtitle={t("sections.students")} />

      <div className="grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
        <AdminStatCard
          label={tStu("stats.total")}
          value={state.status === "loading" ? "—" : stats.total}
          hint={tStu("stats.totalHint")}
        />
        <AdminStatCard
          label={tStu("stats.withEnrollments")}
          value={state.status === "loading" ? "—" : stats.withEnrollments}
          hint={tStu("stats.withEnrollmentsHint")}
        />
        <AdminStatCard
          label={tStu("stats.enrollments")}
          value={state.status === "loading" ? "—" : stats.enrollments}
          hint={tStu("stats.enrollmentsHint")}
        />
        <AdminStatCard
          label={tStu("stats.organizations")}
          value={state.status === "loading" ? "—" : stats.organizations}
          hint={tStu("stats.organizationsHint")}
        />
      </div>

      {state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tStu("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tStu("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={() => setAttempt((n) => n + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tStu("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={students}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tStu("caption")}
          searchPlaceholder={tStu("searchPlaceholder")}
          emptyMessage={tStu("empty")}
          exportFilename="students.csv"
          getRowId={(s) => s.studentId}
          initialSearch={searchParams.get("q") ?? ""}
          onSearchChange={(q) => setQuery({ q })}
        />
      )}
    </section>
  );
}
