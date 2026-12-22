"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { StatusBadge as BaseStatusBadge } from "@/components/ui/status-badge";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { setQuery } from "@/components/admin/query";
import {
  getAdminCourses,
  getAdminReports,
  getAdminTrainers,
  type AdminCourse,
  type AdminCourseStatus,
  type AdminTrainer,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  FilterPill,
} from "../components/AdminPage";
import { toBatchRow, toCatalog, type CourseRow, type CourseState } from "./catalog";
import { StatusBadge, formatCourseDate } from "./CourseParts";
import { NewBatchPanel } from "./NewBatchPanel";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; courses: AdminCourse[] };
type CourseFilter = "all" | AdminCourseStatus;
const COURSE_STATUSES: AdminCourseStatus[] = ["published", "draft", "archived"];

const STATE_TONE = {
  open: "success",
  full: "info",
  closed: "neutral",
  draft: "neutral",
  archived: "neutral",
} as const satisfies Record<CourseState, string>;

const columnHelper = adminTable.createAppColumnHelper<CourseRow>();

// T5.4: course and webinar list for Admins and Coordinators (GET /api/admin/courses).
// Each row opens the editor; `deletedCode` comes from the editor after a delete.
export function CoursesScreen({ deletedCode }: { deletedCode?: string }) {
  const t = useTranslations("Admin");
  const tCourses = useTranslations("Admin.courses");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [trainers, setTrainers] = useState<AdminTrainer[]>([]);
  // null until the report answers; drafts are not in the report and have no seats taken.
  const [seats, setSeats] = useState<Record<string, number> | null>(null);
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "batches" ? "batches" : "courses";
  const searchText = (searchParams.get("q") ?? "").trim().toLowerCase();
  const status = searchParams.get("status") as AdminCourseStatus;
  const filter: CourseFilter = COURSE_STATUSES.includes(status) ? status : "all";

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

  // The list works without trainers and seats, so a failure only leaves a dash or a bare ID.
  useEffect(() => {
    getAdminTrainers().then(
      ({ trainers }) => setTrainers(trainers),
      () => undefined,
    );
    getAdminReports({}).then(
      ({ byCourse }) =>
        setSeats(Object.fromEntries(byCourse.map((c) => [c.courseCode, c.confirmedSeats]))),
      () => undefined,
    );
  }, []);

  const courses = useMemo(() => (state.status === "ready" ? state.courses : []), [state]);
  const catalog = useMemo(() => toCatalog(courses, seats), [courses, seats]);
  const batches = useMemo(
    () =>
      courses
        .filter((course) => filter === "all" || course.status === filter)
        .map((course) => toBatchRow(course, seats)),
    [courses, filter, seats],
  );

  const counts = useMemo(() => {
    const of = (value: AdminCourseStatus) => courses.filter((c) => c.status === value).length;
    return {
      all: courses.length,
      published: of("published"),
      draft: of("draft"),
      archived: of("archived"),
    };
  }, [courses]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor(
          (c) => `${c.title} ${c.category} ${c.batches.map((b) => b.code).join(" ")}`,
          {
            id: "course",
            header: tCourses("columns.course"),
            cell: ({ row }) => {
              const style = CATEGORY_STYLE[row.original.category];
              // A row stands for all batches of a course, so a code search links to its batch.
              const found = searchText
                ? row.original.batches.filter((b) => b.code.toLowerCase().includes(searchText))
                : [];
              return (
                <div className="flex min-w-48 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn("mt-1.5 size-2 shrink-0 rounded-xs", style.cover)}
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-admin-ink">{row.original.title}</p>
                    <p className="mt-0.5 text-[11px] text-admin-muted">{row.original.category}</p>
                    {found.length > 0 ? (
                      <p className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1">
                        {found.map((b) => (
                          <NextLink
                            key={b.id}
                            href={`/admin/courses/${encodeURIComponent(b.id)}`}
                            className={cn(
                              "font-mono text-[11px] font-bold hover:underline",
                              style.text,
                            )}
                          >
                            {b.code}
                          </NextLink>
                        ))}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            },
          },
        ),
        columnHelper.accessor((c) => tCourses(`levels.${c.level}`), {
          id: "level",
          header: tCourses("columns.level"),
          enableGlobalFilter: false,
          cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
        }),
        columnHelper.accessor(
          (c) => tCourses(c.mode === "online_live" ? "webinar" : `modes.${c.mode}`),
          {
            id: "mode",
            header: tCourses("columns.mode"),
            enableGlobalFilter: false,
            cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
          },
        ),
        columnHelper.accessor("fee", {
          header: tCourses("columns.fee"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="font-semibold tabular-nums whitespace-nowrap">${info.getValue()}</span>
          ),
        }),
        columnHelper.accessor((c) => c.batches.length, {
          id: "batches",
          header: tCourses("columns.batches"),
          enableGlobalFilter: false,
          cell: (info) => <span className="block text-center tabular-nums">{info.getValue()}</span>,
        }),
        columnHelper.accessor("state", {
          header: tCourses("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => (
            <BaseStatusBadge tone={STATE_TONE[info.getValue()]}>
              {tCourses(`states.${info.getValue()}`)}
            </BaseStatusBadge>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: () => <span className="sr-only">{tCourses("columns.actions")}</span>,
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
    [searchText, tCourses],
  );

  // Same offerings seen as dated runs: when, who teaches, and how full.
  const batchColumns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((c) => `${c.code} ${c.title} ${c.category}`, {
          id: "course",
          header: tCourses("columns.code"),
          cell: ({ row: { original: c } }) => (
            <div className="min-w-48">
              <NextLink
                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                className={cn(
                  "font-mono font-bold hover:underline",
                  CATEGORY_STYLE[c.category].text,
                )}
              >
                {c.code}
              </NextLink>
              <p className="mt-0.5 text-[11px] text-admin-muted">{c.title}</p>
            </div>
          ),
        }),
        columnHelper.accessor("startsAt", {
          header: tCourses("columns.starts"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{formatCourseDate(info.getValue())}</span>
          ),
        }),
        columnHelper.accessor(
          (c) =>
            c.trainerId ? (trainers.find((tr) => tr.id === c.trainerId)?.name ?? c.trainerId) : "",
          {
            id: "trainer",
            header: tCourses("columns.trainer"),
            cell: (info) =>
              info.getValue() || (
                <span className="text-admin-warn-text">{tCourses("noTrainer")}</span>
              ),
          },
        ),
        columnHelper.accessor((c) => seats?.[c.code] ?? 0, {
          id: "seats",
          header: tCourses("columns.seats"),
          enableGlobalFilter: false,
          cell: ({ row: { original: c } }) => {
            const taken = seats ? (seats[c.code] ?? 0) : null;
            return (
              <div className="min-w-28">
                <p className="text-[12px] tabular-nums">
                  {taken ?? "—"} / {c.capacity}
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-admin-line">
                  <div
                    className={cn("h-full rounded-full", CATEGORY_STYLE[c.category].cover)}
                    style={{
                      width: `${c.capacity > 0 ? Math.min(100, ((taken ?? 0) / c.capacity) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor("deadline", {
          header: tCourses("columns.deadline"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap text-[#4c4944]">
              {formatCourseDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: tCourses("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <StatusBadge status={info.getValue()} />,
        }),
      ]),
    [seats, tCourses, trainers],
  );

  const csvColumns = useMemo<CsvColumn<CourseRow>[]>(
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
    ...COURSE_STATUSES.map((key) => ({ key, label: tCourses(`status.${key}`) })),
  ];

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.courses")}
        subtitle={t("sections.courses")}
        actions={
          <>
            {controls}
            <Button asChild className={ADMIN_BTN_PRIMARY}>
              <NextLink href="/admin/courses/new">{tCourses("add")}</NextLink>
            </Button>
          </>
        }
      />

      {deletedCode && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tCourses("deleted", { code: deletedCode })}
        </p>
      )}

      <div
        role="group"
        aria-label={tCourses("views.legend")}
        className="flex w-fit gap-1 rounded-full bg-[#e9e6e0] p-1"
      >
        {(["courses", "batches"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setQuery({ view: key === "courses" ? "" : key })}
            className={cn(
              "h-10 cursor-pointer rounded-full px-4.5 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
              view === key
                ? "bg-white text-admin-ink shadow-[0_2px_8px_rgb(37_36_34/0.1)]"
                : "text-admin-muted hover:text-admin-ink",
            )}
          >
            {tCourses(`views.${key}`)}{" "}
            {state.status === "ready"
              ? key === "courses"
                ? catalog.length
                : courses.length
              : null}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      {state.status === "error" ? header() : null}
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
          header={header}
          toolbar={
            view === "courses" ? (
              <>
                <h2 className="text-lg font-bold">{tCourses("catalog.title")}</h2>
                <p className="text-[12px] text-admin-muted">{tCourses("catalog.note")}</p>
              </>
            ) : (
              <div
                role="group"
                aria-label={tCourses("filters.legend")}
                className="flex flex-wrap items-center gap-2"
              >
                {filters.map((item) => (
                  <FilterPill
                    key={item.key}
                    count={counts[item.key]}
                    active={filter === item.key}
                    onClick={() => setQuery({ status: item.key === "all" ? "" : item.key })}
                  >
                    {item.label}
                  </FilterPill>
                ))}
              </div>
            )
          }
          data={view === "batches" ? batches : catalog}
          columns={view === "batches" ? batchColumns : columns}
          hideExport={view === "courses"}
          aside={
            view === "courses" && state.status === "ready" && catalog.length > 0 ? (
              <NewBatchPanel
                catalog={catalog}
                trainers={trainers}
                onCreated={(course) =>
                  setState((s) =>
                    s.status === "ready" ? { ...s, courses: [course, ...s.courses] } : s,
                  )
                }
              />
            ) : null
          }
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
