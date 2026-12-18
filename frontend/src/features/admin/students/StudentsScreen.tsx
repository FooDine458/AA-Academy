"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { setQuery } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminStudents, type AdminStudent } from "@/lib/api/client";

type LoadState =
  | { attempt: number; status: "error" }
  | { attempt: number; status: "ready"; students: AdminStudent[] };

const columnHelper = adminTable.createAppColumnHelper<AdminStudent>();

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

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("studentId", {
          header: tStu("columns.studentId"),
          cell: (info) => (
            <span className="font-mono text-sm font-semibold whitespace-nowrap">
              {info.getValue()}
            </span>
          ),
        }),
        // Name and email in one column so the table search finds either.
        columnHelper.accessor((s) => `${s.name} ${s.email}`, {
          id: "student",
          header: tStu("columns.student"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-semibold">{row.original.name}</p>
              <p className="text-sm whitespace-nowrap text-muted-foreground">
                {row.original.email}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("organization", {
          header: tStu("columns.organization"),
          enableGlobalFilter: false,
          cell: (info) => info.getValue() || <span className="text-muted-foreground">-</span>,
        }),
        columnHelper.accessor("enrollmentCount", {
          header: tStu("columns.enrollments"),
          enableGlobalFilter: false,
        }),
        columnHelper.accessor("lastEnrolledAt", {
          header: tStu("columns.lastEnrolledAt"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{formatCourseDate(info.getValue())}</span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tStu("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <Button asChild variant="secondary" size="xs">
              <NextLink
                href={`/admin/students/${encodeURIComponent(row.original.studentId)}`}
                aria-label={tStu("openLabel", { name: row.original.name })}
              >
                {tStu("open")}
              </NextLink>
            </Button>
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
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow text-brand-deep">{t("brand")}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          {t("nav.students")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {t("sections.students")}
        </p>
      </div>

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tStu("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tStu("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => setAttempt((n) => n + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tStu("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={state.status === "ready" ? state.students : []}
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
