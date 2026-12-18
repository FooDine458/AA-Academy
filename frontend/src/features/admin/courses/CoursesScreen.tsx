"use client";

import { AlertTriangleIcon, CheckCircle2Icon, PlusIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminCourses, type AdminCourse } from "@/lib/api/client";

import { StatusBadge, formatCourseDate } from "./CourseParts";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; courses: AdminCourse[] };

const columnHelper = adminTable.createAppColumnHelper<AdminCourse>();

// T5.4: course and webinar list for Admins and Coordinators (GET /api/admin/courses).
// Each row opens the editor; `deletedCode` comes from the editor after a delete.
export function CoursesScreen({ deletedCode }: { deletedCode?: string }) {
  const t = useTranslations("Admin");
  const tCourses = useTranslations("Admin.courses");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminCourses().then(
      ({ courses }) => {
        if (active) setState({ status: "ready", courses });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (active && errorStatus(e) !== 401) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("code", {
          header: tCourses("columns.code"),
          cell: (info) => (
            <span className="font-mono text-sm font-semibold whitespace-nowrap">
              {info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("title", {
          header: tCourses("columns.title"),
          cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
        }),
        columnHelper.accessor("category", { header: tCourses("columns.category") }),
        columnHelper.accessor((course) => tCourses(`modes.${course.mode}`), {
          id: "mode",
          header: tCourses("columns.mode"),
        }),
        columnHelper.accessor("startsAt", {
          header: tCourses("columns.starts"),
          cell: (info) => (
            <span className="whitespace-nowrap text-muted-foreground">
              {formatCourseDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: tCourses("columns.status"),
          cell: (info) => <StatusBadge status={info.getValue()} />,
        }),
        columnHelper.display({
          id: "actions",
          header: tCourses("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <Button asChild variant="secondary" size="xs">
              <NextLink
                href={`/admin/courses/${encodeURIComponent(row.original.id)}`}
                aria-label={tCourses("openLabel", { code: row.original.code })}
              >
                {tCourses("open")}
              </NextLink>
            </Button>
          ),
        }),
      ]),
    [tCourses],
  );

  const csvColumns = useMemo<CsvColumn<AdminCourse>[]>(
    () => [
      { header: tCourses("columns.code"), value: (c) => c.code },
      { header: tCourses("columns.title"), value: (c) => c.title },
      { header: tCourses("columns.category"), value: (c) => c.category },
      { header: tCourses("columns.mode"), value: (c) => tCourses(`modes.${c.mode}`) },
      { header: tCourses("columns.starts"), value: (c) => formatCourseDate(c.startsAt) },
      { header: tCourses("columns.status"), value: (c) => tCourses(`status.${c.status}`) },
    ],
    [tCourses],
  );

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{t("brand")}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
            {t("nav.courses")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {t("sections.courses")}
          </p>
        </div>
        <Button asChild>
          <NextLink href="/admin/courses/new">
            <PlusIcon aria-hidden="true" />
            {tCourses("add")}
          </NextLink>
        </Button>
      </div>

      {deletedCode && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tCourses("deleted", { code: deletedCode })}
        </p>
      )}

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">{tCourses("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tCourses("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tCourses("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={state.status === "ready" ? state.courses : []}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tCourses("caption")}
          searchPlaceholder={tCourses("searchPlaceholder")}
          emptyMessage={tCourses("empty")}
          exportFilename="courses.csv"
          getRowId={(course) => course.id}
        />
      )}
    </section>
  );
}
