"use client";

import { AlertTriangleIcon, CheckCircle2Icon, PlusIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminEvents, type AdminEvent } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
} from "../components/AdminPage";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; events: AdminEvent[] };

const columnHelper = adminTable.createAppColumnHelper<AdminEvent>();

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Phnom_Penh",
});

const formatStarts = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormatter.format(date);
};

const isPast = (event: AdminEvent) => Date.parse(event.endsAt) < Date.now();

// T5.8a: event list for Admins and Coordinators (GET /api/admin/events).
// `deleted` comes from the editor after a delete.
export function EventsScreen({ deleted }: { deleted?: { id: string; name: string } }) {
  const t = useTranslations("Admin");
  const tEvents = useTranslations("Admin.events");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminEvents().then(
      ({ events }) => {
        if (active) setState({ status: "ready", events });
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

  const events = useMemo(() => (state.status === "ready" ? state.events : []), [state]);
  const stats = useMemo(() => {
    const past = events.filter(isPast).length;
    return { total: events.length, upcoming: events.length - past, past };
  }, [events]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        // The accessor text also feeds the search box, so venue and slug are searchable.
        columnHelper.accessor((event) => `${event.title} ${event.slug} ${event.venue}`, {
          id: "title",
          header: tEvents("columns.title"),
          cell: ({ row }) => (
            <div className="min-w-48">
              <p className="text-[13px] font-bold text-admin-ink">{row.original.title}</p>
              <p className="mt-0.5 font-mono text-[11px] text-admin-muted">{row.original.slug}</p>
            </div>
          ),
        }),
        columnHelper.accessor("category", {
          header: tEvents("columns.category"),
          cell: (info) => (
            <span className="inline-flex rounded-full bg-admin-line px-2.5 py-0.5 text-[11px] font-bold text-[#4c4944]">
              {info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("type", { header: tEvents("columns.type") }),
        columnHelper.accessor("startsAt", {
          header: tEvents("columns.starts"),
          cell: (info) => (
            <span className="whitespace-nowrap">{formatStarts(info.getValue())}</span>
          ),
        }),
        columnHelper.accessor((event) => (isPast(event) ? "past" : "upcoming"), {
          id: "when",
          header: tEvents("columns.when"),
          cell: (info) => (
            <span
              className={cn(
                "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap",
                info.getValue() === "past"
                  ? "bg-admin-line text-[#4c4944]"
                  : "bg-status-open-soft text-status-open",
              )}
            >
              {tEvents(`when.${info.getValue()}`)}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tEvents("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/events/${encodeURIComponent(row.original.id)}`}
              aria-label={tEvents("openLabel", { title: row.original.title })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tEvents("open")}
            </NextLink>
          ),
        }),
      ]),
    [tEvents],
  );

  const csvColumns = useMemo<CsvColumn<AdminEvent>[]>(
    () => [
      { header: tEvents("columns.title"), value: (e) => e.title },
      { header: tEvents("columns.slug"), value: (e) => e.slug },
      { header: tEvents("columns.category"), value: (e) => e.category },
      { header: tEvents("columns.type"), value: (e) => e.type },
      { header: tEvents("columns.starts"), value: (e) => e.startsAt },
      { header: tEvents("columns.ends"), value: (e) => e.endsAt },
      { header: tEvents("columns.venue"), value: (e) => e.venue },
      { header: tEvents("columns.summary"), value: (e) => e.summary },
    ],
    [tEvents],
  );

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.events")}
        subtitle={t("sections.events")}
        actions={
          <>
            {controls}
            <Button asChild className={ADMIN_BTN_PRIMARY}>
              <NextLink href="/admin/events/new">
                <PlusIcon aria-hidden="true" />
                {tEvents("add")}
              </NextLink>
            </Button>
          </>
        }
      />

      {deleted && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEvents("deleted", { title: deleted.name })}
        </p>
      )}

      <div className="grid auto-cols-[minmax(160px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-0.5 lg:grid-flow-row lg:grid-cols-3">
        <AdminStatCard
          label={tEvents("stats.total")}
          value={state.status === "loading" ? "—" : stats.total}
          hint={tEvents("stats.totalHint")}
        />
        <AdminStatCard
          label={tEvents("stats.upcoming")}
          value={state.status === "loading" ? "—" : stats.upcoming}
          hint={tEvents("stats.upcomingHint")}
          tone="success"
        />
        <AdminStatCard
          label={tEvents("stats.past")}
          value={state.status === "loading" ? "—" : stats.past}
          hint={tEvents("stats.pastHint")}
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
              <h2 className="text-lg font-bold">{tEvents("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tEvents("loadErrorText")}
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
            {tEvents("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          header={header}
          data={events}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tEvents("caption")}
          searchPlaceholder={tEvents("searchPlaceholder")}
          emptyMessage={tEvents("empty")}
          exportFilename="events.csv"
          getRowId={(event) => event.id}
        />
      )}
    </section>
  );
}
