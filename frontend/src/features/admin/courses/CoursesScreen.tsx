"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminCourses, type AdminCourse, type AdminCourseStatus } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  FilterPill,
} from "../components/AdminPage";
import { StatusBadge, formatCourseDate } from "./CourseParts";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; courses: AdminCourse[] };
type CourseFilter = "all" | AdminCourseStatus;

const columnHelper = adminTable.createAppColumnHelper<AdminCourse>();

// T5.4: course and webinar list for Admins and Coordinators (GET /api/admin/courses).
// Each row opens the editor; `deletedCode` comes from the editor after a delete.
export function CoursesScreen({ deletedCode }: { deletedCode?: string }) {
  const t = useTranslations("Admin");
  const tCourses = useTranslations("Admin.courses");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<CourseFilter>("all");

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

  const courses = useMemo(() => (state.status === "ready" ? state.courses : []), [state]);
  const visible = useMemo(
    () => (filter === "all" ? courses : courses.filter((course) => course.status === filter)),
    [courses, filter],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((c) => `${c.code} ${c.title} ${c.category}`, {
          id: "course",
          header: tCourses("columns.course"),
          cell: ({ row }) => {
            const style = CATEGORY_STYLE[row.original.category];
            return (
              <div className="flex min-w-56 items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn("mt-1.5 size-2 shrink-0 rounded-xs", style.cover)}
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-admin-ink">{row.original.title}</p>
                  <p className="mt-0.5 text-[11px] text-admin-muted">
                    <span className="font-mono font-semibold">{row.original.code}</span> ·{" "}
                    {row.original.category}
                  </p>
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor((c) => tCourses(`levels.${c.level}`), {
          id: "level",
          header: tCourses("columns.level"),
          enableGlobalFilter: false,
          cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
        }),
        columnHelper.accessor((course) => tCourses(`modes.${course.mode}`), {
          id: "mode",
          header: tCourses("columns.mode"),
          enableGlobalFilter: false,
          cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
        }),
        columnHelper.accessor("fee", {
          header: tCourses("columns.fee"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="font-semibold tabular-nums whitespace-nowrap">
              ${info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("startsAt", {
          header: tCourses("columns.starts"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap text-admin-muted">
              {formatCourseDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: tCourses("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <StatusBadge status={info.getValue()} />,
        }),
        columnHelper.display({
          id: "actions",
          header: tCourses("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/courses/${encodeURIComponent(row.original.id)}`}
              aria-label={tCourses("openLabel", { code: row.original.code })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tCourses("edit")}
            </NextLink>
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
      { header: tCourses("columns.level"), value: (c) => tCourses(`levels.${c.level}`) },
      { header: tCourses("columns.mode"), value: (c) => tCourses(`modes.${c.mode}`) },
      { header: tCourses("columns.fee"), value: (c) => c.fee },
      { header: tCourses("columns.starts"), value: (c) => formatCourseDate(c.startsAt) },
      { header: tCourses("columns.status"), value: (c) => tCourses(`status.${c.status}`) },
    ],
    [tCourses],
  );

  const filters: { key: CourseFilter; label: string }[] = [
    { key: "all", label: tCourses("filters.all") },
    { key: "published", label: tCourses("status.published") },
    { key: "draft", label: tCourses("status.draft") },
    { key: "archived", label: tCourses("status.archived") },
  ];

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.courses")}
        subtitle={t("sections.courses")}
        actions={
          <Button asChild className={ADMIN_BTN_PRIMARY}>
            <NextLink href="/admin/courses/new">{tCourses("add")}</NextLink>
          </Button>
        }
      />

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
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">{tCourses("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tCourses("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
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
          data={visible}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tCourses("caption")}
          searchPlaceholder={tCourses("searchPlaceholder")}
          emptyMessage={tCourses("empty")}
          exportFilename="courses.csv"
          getRowId={(course) => course.id}
          toolbar={
            <div
              role="group"
              aria-label={tCourses("filters.legend")}
              className="flex flex-wrap items-center gap-2"
            >
              {filters.map((item) => (
                <FilterPill
                  key={item.key}
                  active={filter === item.key}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                </FilterPill>
              ))}
            </div>
          }
        />
      )}
    </section>
  );
}
