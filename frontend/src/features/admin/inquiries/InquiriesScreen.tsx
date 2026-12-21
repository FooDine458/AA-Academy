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
import { setQuery } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminInquiries, type AdminInquiry } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import {
  INQUIRY_STATUSES,
  INQUIRY_TOPICS,
  messagePreview,
  parseInquiryFilters,
  type InquiryFilters,
  type InquiryStatus,
} from "./rules";

type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; inquiries: AdminInquiry[] };

const STATUS_TONE = {
  open: "success",
  closed: "neutral",
} as const satisfies Record<InquiryStatus, "success" | "neutral">;

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const t = useTranslations("Admin.inquiries.status");
  return <BaseStatusBadge tone={STATUS_TONE[status]}>{t(status)}</BaseStatusBadge>;
}

const columnHelper = adminTable.createAppColumnHelper<AdminInquiry>();
const smallControl = cn(controlClass, "h-9 w-auto rounded-full bg-white px-3 text-[12px]");

// T5.8b: inquiries inbox for Admins and Coordinators (GET /api/admin/inquiries).
export function InquiriesScreen() {
  const t = useTranslations("Admin");
  const tInq = useTranslations("Admin.inquiries");
  const searchParams = useSearchParams();
  const filters = parseInquiryFilters(searchParams);
  const filterKey = JSON.stringify(filters);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${filterKey}#${attempt}`;
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };

  useEffect(() => {
    let active = true;
    getAdminInquiries(JSON.parse(requestKey.split("#")[0]) as InquiryFilters).then(
      ({ inquiries }) => {
        if (active) setLoaded({ key: requestKey, status: "ready", inquiries });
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

  const hasFilters = Object.values(filters).some(Boolean);
  const inquiries = useMemo(
    () => (loaded?.key === requestKey && loaded.status === "ready" ? loaded.inquiries : []),
    [loaded, requestKey],
  );
  const stats = useMemo(
    () => ({
      total: inquiries.length,
      open: inquiries.filter((inquiry) => inquiry.status === "open").length,
      closed: inquiries.filter((inquiry) => inquiry.status === "closed").length,
    }),
    [inquiries],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        // Name, email, ID and message feed global search so staff can find any sender or keyword.
        columnHelper.accessor((i) => `${i.name} ${i.email} ${i.id} ${i.message}`, {
          id: "sender",
          header: tInq("columns.sender"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-admin-ink">{row.original.name}</p>
              <p className="mt-0.5 text-[12px] whitespace-nowrap text-admin-muted">
                {row.original.email}
              </p>
            </div>
          ),
        }),
        columnHelper.accessor("topic", {
          header: tInq("columns.topic"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{tInq(`topics.${info.getValue()}`)}</span>
          ),
        }),
        columnHelper.accessor("message", {
          header: tInq("columns.message"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: (info) => (
            <p className="max-w-md text-[12px] text-admin-muted">
              {messagePreview(info.getValue())}
            </p>
          ),
        }),
        columnHelper.accessor("createdAt", {
          header: tInq("columns.received"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap text-admin-muted">
              {formatCourseDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.accessor("status", {
          header: tInq("columns.status"),
          enableGlobalFilter: false,
          cell: (info) => <InquiryStatusBadge status={info.getValue()} />,
        }),
        columnHelper.display({
          id: "actions",
          header: tInq("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/inquiries/${encodeURIComponent(row.original.id)}`}
              aria-label={tInq("openLabel", { name: row.original.name })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tInq("open")}
            </NextLink>
          ),
        }),
      ]),
    [tInq],
  );

  const csvColumns = useMemo<CsvColumn<AdminInquiry>[]>(
    () => [
      { header: tInq("csv.id"), value: (i) => i.id },
      { header: tInq("csv.name"), value: (i) => i.name },
      { header: tInq("csv.email"), value: (i) => i.email },
      { header: tInq("csv.phone"), value: (i) => i.phone },
      { header: tInq("columns.topic"), value: (i) => tInq(`topics.${i.topic}`) },
      { header: tInq("csv.locale"), value: (i) => tInq(`locales.${i.locale}`) },
      { header: tInq("columns.message"), value: (i) => i.message },
      { header: tInq("columns.received"), value: (i) => formatCourseDate(i.createdAt) },
      { header: tInq("columns.status"), value: (i) => tInq(`status.${i.status}`) },
      {
        header: tInq("csv.closedAt"),
        value: (i) => (i.closedAt ? formatCourseDate(i.closedAt) : ""),
      },
    ],
    [tInq],
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader title={t("nav.inquiries")} subtitle={t("sections.inquiries")} />

      <div className="grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
        <AdminStatCard
          label={tInq("stats.total")}
          value={state.status === "loading" ? "—" : stats.total}
          hint={tInq("stats.totalHint")}
        />
        <AdminStatCard
          label={tInq("stats.open")}
          value={state.status === "loading" ? "—" : stats.open}
          hint={tInq("stats.openHint")}
          tone="success"
        />
        <AdminStatCard
          label={tInq("stats.closed")}
          value={state.status === "loading" ? "—" : stats.closed}
          hint={tInq("stats.closedHint")}
          tone="muted"
        />
      </div>

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{tInq("filters.legend")}</legend>
        <FilterPill active={!filters.status} onClick={() => setQuery({ status: "" })}>
          {tInq("filters.all")}
        </FilterPill>
        {INQUIRY_STATUSES.map((status) => (
          <FilterPill
            key={status}
            active={filters.status === status}
            onClick={() => setQuery({ status: filters.status === status ? "" : status })}
          >
            {tInq(`status.${status}`)}
          </FilterPill>
        ))}
        <label className="sr-only" htmlFor="inquiries-topic-filter">
          {tInq("filters.topic")}
        </label>
        <select
          id="inquiries-topic-filter"
          className={cn(smallControl, "max-w-56")}
          value={filters.topic}
          onChange={(e) => setQuery({ topic: e.target.value })}
        >
          <option value="">{tInq("filters.allTopics")}</option>
          {INQUIRY_TOPICS.map((topic) => (
            <option key={topic} value={topic}>
              {tInq(`topics.${topic}`)}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasFilters}
          onClick={() => setQuery({ status: "", topic: "" })}
          className={cn("h-9 rounded-full", ADMIN_BTN_OUTLINE)}
        >
          <XIcon aria-hidden="true" />
          {tInq("filters.clear")}
        </Button>
      </fieldset>

      {state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tInq("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tInq("loadErrorText")}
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
            {tInq("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={inquiries}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tInq("caption")}
          searchPlaceholder={tInq("searchPlaceholder")}
          emptyMessage={hasFilters ? tInq("emptyFiltered") : tInq("empty")}
          exportFilename="inquiries.csv"
          getRowId={(i) => i.id}
          initialSearch={searchParams.get("q") ?? ""}
          onSearchChange={(q) => setQuery({ q })}
        />
      )}
    </section>
  );
}
