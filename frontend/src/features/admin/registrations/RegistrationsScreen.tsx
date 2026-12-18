"use client";

import { AlertTriangleIcon, RefreshCwIcon, XIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import {
  getAdminCourses,
  getAdminRegistrations,
  type AdminRegistration,
  type EnrollmentStatus,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { parseRegistrationFilters, REGISTRATION_STATUSES, type RegistrationFilters } from "./rules";

// `key` is the filters + attempt a result belongs to; any other key means still loading.
type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; registrations: AdminRegistration[] };

const STATUS_TONE: Record<EnrollmentStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  confirmed: "bg-status-open-soft text-status-open",
  cancelled: "bg-secondary text-muted-foreground",
};

export function RegistrationStatusBadge({ status }: { status: EnrollmentStatus }) {
  const t = useTranslations("Admin.registrations.status");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap",
        STATUS_TONE[status],
      )}
    >
      {t(status)}
    </span>
  );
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
const smallControl = cn(controlClass, "h-10 rounded-full bg-card px-3 text-sm");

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

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("reference", {
          header: tReg("columns.reference"),
          cell: (info) => (
            <span className="font-mono text-sm font-semibold whitespace-nowrap">
              {info.getValue()}
            </span>
          ),
        }),
        // Name and email in one column so the table search finds either.
        columnHelper.accessor((r) => `${r.name} ${r.email}`, {
          id: "student",
          header: tReg("columns.student"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-semibold">{row.original.name}</p>
              <p className="text-sm whitespace-nowrap text-muted-foreground">
                {row.original.email}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("courseCode", {
          header: tReg("columns.course"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-mono text-sm font-semibold whitespace-nowrap">
                {row.original.courseCode}
              </p>
              <p className="text-sm text-muted-foreground">{row.original.courseTitle}</p>
            </div>
          ),
        }),
        columnHelper.accessor("enrolledAt", {
          header: tReg("columns.enrolledAt"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{formatCourseDate(info.getValue())}</span>
          ),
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
            <Button asChild variant="secondary" size="xs">
              <NextLink
                href={`/admin/registrations/${encodeURIComponent(row.original.reference)}`}
                aria-label={tReg("openLabel", { reference: row.original.reference })}
              >
                {tReg("open")}
              </NextLink>
            </Button>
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
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow text-brand-deep">{t("brand")}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          {t("nav.registrations")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {t("sections.registrations")}
        </p>
      </div>

      <fieldset className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <legend className="sr-only">{tReg("filters.legend")}</legend>
        <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
          {tReg("filters.course")}
          <select
            className={smallControl}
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
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {tReg("filters.status")}
          <select
            className={smallControl}
            value={filters.status}
            onChange={(e) => setQuery({ status: e.target.value })}
          >
            <option value="">{tReg("filters.allStatuses")}</option>
            {REGISTRATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tReg(`status.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {tReg("filters.from")}
          <input
            type="date"
            className={smallControl}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => setQuery({ from: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {tReg("filters.to")}
          <input
            type="date"
            className={smallControl}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => setQuery({ to: e.target.value })}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasFilters}
          onClick={() => setQuery({ course: "", status: "", from: "", to: "" })}
        >
          <XIcon aria-hidden="true" />
          {tReg("filters.clear")}
        </Button>
      </fieldset>

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tReg("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tReg("loadErrorText")}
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
            {tReg("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={state.status === "ready" ? state.registrations : []}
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
