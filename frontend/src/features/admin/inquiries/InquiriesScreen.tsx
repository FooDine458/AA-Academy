"use client";

import { AlertTriangleIcon, RefreshCwIcon, XIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { StatusBadge as BaseStatusBadge } from "@/components/ui/status-badge";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { setQuery } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminInquiries, type AdminInquiry } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import {
  INQUIRY_STATUSES,
  INQUIRY_TOPICS,
  parseInquiryFilters,
  type InquiryFilters,
  type InquiryStatus,
} from "./rules";

type LoadState =
  { key: string; status: "error" } | { key: string; status: "ready"; inquiries: AdminInquiry[] };

const STATUS_TONE = {
  open: "success",
  closed: "neutral",
} as const satisfies Record<InquiryStatus, "success" | "neutral">;

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const t = useTranslations("Admin.inquiries.status");
  return <BaseStatusBadge tone={STATUS_TONE[status]}>{t(status)}</BaseStatusBadge>;
}

const columnHelper = adminTable.createAppColumnHelper<AdminInquiry>();
const smallControl = cn(controlClass, "h-9 w-auto rounded-[10px] bg-white px-3 text-[13px]");

// T5.8b: inquiries inbox for Admins and Coordinators (GET /api/admin/inquiries).
export function InquiriesScreen() {
  const t = useTranslations("Admin");
  const tInq = useTranslations("Admin.inquiries");
  const searchParams = useSearchParams();
  const filters = parseInquiryFilters(searchParams);
  // Status is filtered here, not by the API, so the cards and pills can count every status.
  const filterKey = JSON.stringify({ ...filters, status: "" });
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
  const visible = useMemo(
    () => inquiries.filter((i) => !filters.status || i.status === filters.status),
    [inquiries, filters.status],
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
            <button
              type="button"
              className="cursor-pointer rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
            >
              <span className="block font-semibold text-admin-ink">{row.original.name}</span>
              <span className="mt-0.5 block text-[12px] whitespace-nowrap text-admin-muted">
                {row.original.email}
              </span>
            </button>
          ),
        }),
        columnHelper.accessor("topic", {
          header: tInq("columns.topic"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{tInq(`topics.${info.getValue()}`)}</span>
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

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.inquiries")}
        subtitle={t("sections.inquiries")}
        actions={controls}
      />

      <div className="grid auto-cols-[minmax(160px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-0.5 lg:grid-flow-row lg:grid-cols-3">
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
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      {state.status === "error" ? header() : null}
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
          header={header}
          detail={(inquiry) => <InquiryPanel inquiry={inquiry} />}
          toolbar={
            <fieldset className="flex flex-wrap items-center gap-2">
              <legend className="sr-only">{tInq("filters.legend")}</legend>
              <FilterPill
                active={!filters.status}
                count={stats.total}
                onClick={() => setQuery({ status: "" })}
              >
                {tInq("filters.all")}
              </FilterPill>
              {INQUIRY_STATUSES.map((status) => (
                <FilterPill
                  key={status}
                  count={stats[status]}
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
                className={cn("h-9 rounded-[10px]", ADMIN_BTN_OUTLINE)}
              >
                <XIcon aria-hidden="true" />
                {tInq("filters.clear")}
              </Button>
            </fieldset>
          }
          data={visible}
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

function InquiryPanel({ inquiry: i }: { inquiry: AdminInquiry }) {
  const tInq = useTranslations("Admin.inquiries");
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{i.name}</h2>
        <InquiryStatusBadge status={i.status} />
      </div>
      <dl className="mt-4 border-b border-admin-line">
        <DetailRow label={tInq("csv.email")}>{i.email}</DetailRow>
        <DetailRow label={tInq("csv.phone")}>{i.phone || tInq("detail.none")}</DetailRow>
        <DetailRow label={tInq("columns.topic")}>{tInq(`topics.${i.topic}`)}</DetailRow>
        <DetailRow label={tInq("columns.received")}>{formatCourseDate(i.createdAt)}</DetailRow>
      </dl>
      <h3 className="mt-4 text-sm font-bold">{tInq("columns.message")}</h3>
      <p className="mt-2.5 rounded-md bg-admin-soft p-3 text-[13px] leading-relaxed break-words whitespace-pre-wrap">
        {i.message}
      </p>
      <Button asChild className={cn("mt-4 w-full", ADMIN_BTN_PRIMARY)}>
        <NextLink href={`/admin/inquiries/${encodeURIComponent(i.id)}`}>
          {tInq("panel.open")}
        </NextLink>
      </Button>
    </>
  );
}
