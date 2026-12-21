"use client";

import { AlertTriangleIcon, RefreshCwIcon, XIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { StatusBadge as BaseStatusBadge } from "@/components/ui/status-badge";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  getAdminCourses,
  getAdminRegistrations,
  type AdminRegistration,
  type EnrollmentStatus,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import { parseRegistrationFilters, REGISTRATION_STATUSES, type RegistrationFilters } from "./rules";

// `key` is the filters + attempt a result belongs to; any other key means still loading.
type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; registrations: AdminRegistration[] };

const STATUS_TONE = {
  pending: "warning",
  confirmed: "success",
  cancelled: "neutral",
} as const satisfies Record<EnrollmentStatus, "warning" | "success" | "neutral">;

export function RegistrationStatusBadge({ status }: { status: EnrollmentStatus }) {
  const t = useTranslations("Admin.registrations.status");
  return <BaseStatusBadge tone={STATUS_TONE[status]}>{t(status)}</BaseStatusBadge>;
}

// Keeps filters and search in the URL without a server round trip (Next syncs useSearchParams).
export function setQuery(updates: Record<string, string>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(updates)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

const columnHelper = adminTable.createAppColumnHelper<AdminRegistration>();
const smallControl = cn(controlClass, "h-9 w-auto rounded-full bg-white px-3 text-[12px]");
const dateControl = cn(smallControl, "w-[9.5rem]");

const enrolledFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Phnom_Penh",
});

const formatEnrolled = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : enrolledFormatter.format(date);
};

// T5.6: registrations list for Admins and Coordinators (GET /api/admin/registrations).
export function RegistrationsScreen() {
  const t = useTranslations("Admin");
  const tReg = useTranslations("Admin.registrations");
  const searchParams = useSearchParams();
  const filters = parseRegistrationFilters(searchParams);
  const filterKey = JSON.stringify(filters);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${filterKey}#${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };
  const [courseOptions, setCourseOptions] = useState<{ code: string; title: string }[]>([]);

  useEffect(() => {
    let active = true;
    getAdminRegistrations(JSON.parse(requestKey.split("#")[0]) as RegistrationFilters).then(
      ({ registrations }) => {
        if (active) setLoaded({ key: requestKey, status: "ready", registrations });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  useEffect(() => {
    // The course filter still works by URL if this fails; the select just lists fewer courses.
    getAdminCourses().then(
      ({ courses }) => setCourseOptions(courses.map(({ code, title }) => ({ code, title }))),
      () => undefined,
    );
  }, []);

  const options =
    filters.course && !courseOptions.some((c) => c.code === filters.course)
      ? [{ code: filters.course, title: "" }, ...courseOptions]
      : courseOptions;
  const hasFilters = Object.values(filters).some(Boolean);
  const registrations = useMemo(
    () =>
      loaded?.key === requestKey && loaded.status === "ready" ? loaded.registrations : [],
    [loaded, requestKey],
  );
  const counts = useMemo(
    () => ({
      total: registrations.length,
      pending: registrations.filter((r) => r.status === "pending").length,
      confirmed: registrations.filter((r) => r.status === "confirmed").length,
      cancelled: registrations.filter((r) => r.status === "cancelled").length,
    }),
    [registrations],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("reference", {
          header: tReg("columns.reference"),
          cell: (info) => (
            <div className="min-w-0">
              <NextLink
                href={`/admin/registrations/${encodeURIComponent(info.getValue())}`}
                className="font-mono text-[12px] font-bold whitespace-nowrap text-admin-ink hover:text-admin-brand"
              >
                {info.getValue()}
              </NextLink>
              <p className="mt-0.5 text-[11px] whitespace-nowrap text-admin-muted">
                {formatEnrolled(info.row.original.enrolledAt)}
              </p>
            </div>
          ),
        }),
        // Name, student ID and email in one column so the table search finds any of them.
        columnHelper.accessor((r) => `${r.name} ${r.email} ${r.studentId}`, {
          id: "student",
          header: tReg("columns.student"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-admin-ink">{row.original.name}</p>
              <p className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-admin-muted">
                {row.original.studentId}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("courseCode", {
          header: tReg("columns.course"),
          cell: ({ row }) => {
            const style = CATEGORY_STYLE[row.original.category];
            return (
              <div className="min-w-0">
                <NextLink
                  href={`/admin/registrations?course=${encodeURIComponent(row.original.courseCode)}`}
                  className={cn("font-mono text-[12px] font-bold whitespace-nowrap hover:underline", style.text)}
                >
                  {row.original.courseCode}
                </NextLink>
                <p className="mt-0.5 max-w-56 truncate text-[12px] text-admin-muted">
                  {row.original.courseTitle}
                </p>
              </div>
            );
          },
        }),
        columnHelper.accessor("status", {
          header: tReg("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <RegistrationStatusBadge status={info.getValue()} />,
        }),
        columnHelper.display({
          id: "actions",
          header: tReg("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/registrations/${encodeURIComponent(row.original.reference)}`}
              aria-label={tReg("openLabel", { reference: row.original.reference })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tReg("open")}
            </NextLink>
          ),
        }),
      ]),
    [tReg],
  );

  const csvColumns = useMemo<CsvColumn<AdminRegistration>[]>(
    () => [
      { header: tReg("columns.reference"), value: (r) => r.reference },
      { header: tReg("csv.studentId"), value: (r) => r.studentId },
      { header: tReg("csv.name"), value: (r) => r.name },
      { header: tReg("csv.email"), value: (r) => r.email },
      { header: tReg("csv.phone"), value: (r) => r.phone },
      { header: tReg("csv.organization"), value: (r) => r.organization },
      { header: tReg("csv.position"), value: (r) => r.position },
      { header: tReg("csv.courseCode"), value: (r) => r.courseCode },
      { header: tReg("csv.courseTitle"), value: (r) => r.courseTitle },
      { header: tReg("columns.enrolledAt"), value: (r) => formatCourseDate(r.enrolledAt) },
      { header: tReg("columns.status"), value: (r) => tReg(`status.${r.status}`) },
    ],
    [tReg],
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("nav.registrations")} subtitle={t("sections.registrations")} />

      <div className="grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
        <AdminStatCard
          label={tReg("stats.total")}
          value={state.status === "loading" ? "—" : counts.total}
          hint={tReg("stats.totalHint")}
        />
        <AdminStatCard
          label={tReg("stats.pending")}
          value={state.status === "loading" ? "—" : counts.pending}
          hint={tReg("stats.pendingHint")}
          tone="warn"
        />
        <AdminStatCard
          label={tReg("stats.confirmed")}
          value={state.status === "loading" ? "—" : counts.confirmed}
          hint={tReg("stats.confirmedHint")}
          tone="success"
        />
        <AdminStatCard
          label={tReg("stats.cancelled")}
          value={state.status === "loading" ? "—" : counts.cancelled}
          hint={tReg("stats.cancelledHint")}
          tone="muted"
        />
      </div>

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{tReg("filters.legend")}</legend>
        <FilterPill active={!filters.status} onClick={() => setQuery({ status: "" })}>
          {tReg("filters.all")}
        </FilterPill>
        {REGISTRATION_STATUSES.map((s) => (
          <FilterPill
            key={s}
            active={filters.status === s}
            onClick={() => setQuery({ status: filters.status === s ? "" : s })}
          >
            {tReg(`status.${s}`)}
          </FilterPill>
        ))}
        <label className="sr-only" htmlFor="registrations-course-filter">
          {tReg("filters.course")}
        </label>
        <select
          id="registrations-course-filter"
          className={cn(smallControl, "max-w-56")}
          value={filters.course}
          onChange={(e) => setQuery({ course: e.target.value })}
        >
          <option value="">{tReg("filters.allCourses")}</option>
          {options.map((c) => (
            <option key={c.code} value={c.code}>
              {c.title ? `${c.code} · ${c.title}` : c.code}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="registrations-from-filter">
          {tReg("filters.from")}
        </label>
        <input
          id="registrations-from-filter"
          type="date"
          aria-label={tReg("filters.from")}
          className={dateControl}
          value={filters.from}
          max={filters.to || undefined}
          onChange={(e) => setQuery({ from: e.target.value })}
        />
        <label className="sr-only" htmlFor="registrations-to-filter">
          {tReg("filters.to")}
        </label>
        <input
          id="registrations-to-filter"
          type="date"
          aria-label={tReg("filters.to")}
          className={dateControl}
          value={filters.to}
          min={filters.from || undefined}
          onChange={(e) => setQuery({ to: e.target.value })}
        />
        {hasFilters ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn("h-9 rounded-full", ADMIN_BTN_OUTLINE)}
            onClick={() => setQuery({ course: "", status: "", from: "", to: "", q: "" })}
          >
            <XIcon aria-hidden="true" />
            {tReg("filters.clear")}
          </Button>
        ) : null}
      </fieldset>

      {state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tReg("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tReg("loadErrorText")}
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
            {tReg("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={registrations}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tReg("caption")}
          searchPlaceholder={tReg("searchPlaceholder")}
          emptyMessage={hasFilters ? tReg("emptyFiltered") : tReg("empty")}
          exportFilename="registrations.csv"
          getRowId={(r) => r.reference}
          initialSearch={searchParams.get("q") ?? ""}
          onSearchChange={(q) => setQuery({ q })}
        />
      )}
    </section>
  );
}
