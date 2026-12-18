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
import { setQuery } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminInquiries, type AdminInquiry } from "@/lib/api/client";
import { cn } from "@/lib/utils";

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

const STATUS_TONE: Record<InquiryStatus, string> = {
  open: "bg-status-open-soft text-status-open",
  closed: "bg-secondary text-muted-foreground",
};

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const t = useTranslations("Admin.inquiries.status");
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

const columnHelper = adminTable.createAppColumnHelper<AdminInquiry>();
const smallControl = cn(controlClass, "h-10 rounded-full bg-card px-3 text-sm");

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

  const columns = useMemo(
    () =>
      columnHelper.columns([
        // Name, email, ID and message feed global search so staff can find any sender or keyword.
        columnHelper.accessor((i) => `${i.name} ${i.email} ${i.id} ${i.message}`, {
          id: "sender",
          header: tInq("columns.sender"),
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-semibold">{row.original.name}</p>
              <p className="text-sm whitespace-nowrap text-muted-foreground">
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
            <p className="max-w-md text-sm text-muted-foreground">
              {messagePreview(info.getValue())}
            </p>
          ),
        }),
        columnHelper.accessor("createdAt", {
          header: tInq("columns.received"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap">{formatCourseDate(info.getValue())}</span>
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
            <Button asChild variant="secondary" size="xs">
              <NextLink
                href={`/admin/inquiries/${encodeURIComponent(row.original.id)}`}
                aria-label={tInq("openLabel", { name: row.original.name })}
              >
                {tInq("open")}
              </NextLink>
            </Button>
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
      { header: tInq("csv.closedAt"), value: (i) => (i.closedAt ? formatCourseDate(i.closedAt) : "") },
    ],
    [tInq],
  );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow text-brand-deep">{t("brand")}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          {t("nav.inquiries")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {t("sections.inquiries")}
        </p>
      </div>

      <fieldset className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <legend className="sr-only">{tInq("filters.legend")}</legend>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {tInq("filters.status")}
          <select
            className={smallControl}
            value={filters.status}
            onChange={(e) => setQuery({ status: e.target.value })}
          >
            <option value="">{tInq("filters.allStatuses")}</option>
            {INQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tInq(`status.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {tInq("filters.topic")}
          <select
            className={smallControl}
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
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasFilters}
          onClick={() => setQuery({ status: "", topic: "" })}
        >
          <XIcon aria-hidden="true" />
          {tInq("filters.clear")}
        </Button>
      </fieldset>

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tInq("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tInq("loadErrorText")}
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
            {tInq("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={state.status === "ready" ? state.inquiries : []}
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
