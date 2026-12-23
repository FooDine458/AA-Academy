"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { getAdminTrainers } from "@/lib/api/client";
import type { BatchStatus } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { ControlField, controlClass } from "../courses/CourseParts";
import { useLoad } from "../payments/useLoad";
import { BatchBadge, LoadError } from "../trainer-portal/shared";
import { getBatches, type AdminBatch } from "./api";
import { CapacityBar, formatDay, LINK } from "./parts";

const STATUSES: BatchStatus[] = [
  "draft",
  "open",
  "full",
  "closed",
  "running",
  "completed",
  "cancelled",
];
const FILTERS = ["q", "status", "category", "trainer", "from", "to", "page"] as const;

export function BatchesScreen() {
  const t = useTranslations("Admin");
  const tb = useTranslations("Admin.batches");
  const tStatus = useTranslations("Admin.trainerPortal.status");
  const params = useSearchParams();
  const query = Object.fromEntries(FILTERS.map((key) => [key, params.get(key) ?? ""]));
  const typed = query.q.trim();
  // The API searches, so wait for typing to pause.
  const [q, setQ] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const request = { ...query, q };
  const list = useLoad(JSON.stringify(request), () => getBatches(request));
  // Without the list the filter only offers "All trainers", and the table still works.
  const trainers = useLoad("trainers", getAdminTrainers);

  // Kept while the next page loads, so the pill counts do not blink.
  const [counts, setCounts] = useState<Record<BatchStatus, number>>();
  if (list.data && list.data.statusCounts !== counts) setCounts(list.data.statusCounts);

  const filtered = FILTERS.some((key) => key !== "page" && query[key]);
  const data = list.data;
  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.batches")}
        subtitle={tb("list.subtitle")}
        actions={
          <>
            <SearchBox
              value={typed}
              onSearch={(q) => setQuery({ q })}
              label={tb("list.searchLabel")}
              placeholder={tb("list.searchPlaceholder")}
            />
            <Button asChild>
              <NextLink href="/admin/courses?view=batches">{tb("list.new")}</NextLink>
            </Button>
          </>
        }
      />

      <div role="group" aria-label={tb("list.statusFilter")} className="flex flex-wrap gap-2">
        {(["", ...STATUSES] as const).map((status) => (
          <FilterPill
            key={status}
            active={query.status === status}
            count={
              counts &&
              (status ? (counts[status] ?? 0) : STATUSES.reduce((n, s) => n + (counts[s] ?? 0), 0))
            }
            onClick={() => setQuery({ status })}
          >
            {status ? tStatus(status) : tb("list.all")}
          </FilterPill>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ControlField id="batches-category" label={tb("list.category")}>
          {() => (
            <select
              id="batches-category"
              className={controlClass}
              value={query.category}
              onChange={(e) => setQuery({ category: e.target.value })}
            >
              <option value="">{tb("list.allCategories")}</option>
              {Object.keys(CATEGORY_STYLE).map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        <ControlField id="batches-trainer" label={tb("list.trainer")}>
          {() => (
            <select
              id="batches-trainer"
              className={controlClass}
              value={query.trainer}
              onChange={(e) => setQuery({ trainer: e.target.value })}
            >
              <option value="">{tb("list.allTrainers")}</option>
              {trainers.data?.trainers.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.name}
                </option>
              ))}
            </select>
          )}
        </ControlField>
        {(["from", "to"] as const).map((key) => (
          <ControlField key={key} id={`batches-${key}`} label={tb(`list.${key}`)}>
            {() => (
              <input
                id={`batches-${key}`}
                type="date"
                className={controlClass}
                value={query[key]}
                onChange={(e) => setQuery({ [key]: e.target.value })}
              />
            )}
          </ControlField>
        ))}
      </div>

      {list.error !== undefined ? (
        <LoadError message={tb("list.loadError")} onRetry={list.retry} />
      ) : !data ? (
        <p role="status" className={cn(ADMIN_PANEL, "p-6 text-sm text-admin-muted")}>
          {tb("loading")}
        </p>
      ) : data.batches.length === 0 ? (
        <p role="status" className={cn(ADMIN_PANEL, "p-6 text-sm text-admin-muted")}>
          {tb(filtered ? "list.noMatch" : "list.empty")}
        </p>
      ) : (
        <BatchTable batches={data.batches} />
      )}

      {data && pageCount > 1 ? (
        <nav
          aria-label={tb("list.pages")}
          className="flex items-center justify-end gap-3 text-[12px] text-admin-muted"
        >
          {([-1, 1] as const).map((step) => (
            <Button
              key={step}
              type="button"
              variant="outline"
              className={cn("h-9 text-[13px]", ADMIN_BTN_OUTLINE, step === 1 && "order-last")}
              disabled={data.page + step < 1 || data.page + step > pageCount}
              onClick={() => setQuery({ page: String(data.page + step) })}
            >
              {tb(step === 1 ? "list.next" : "list.previous")}
            </Button>
          ))}
          <span>{tb("list.pageOf", { page: data.page, count: pageCount })}</span>
        </nav>
      ) : null}
    </section>
  );
}

function BatchTable({ batches }: { batches: AdminBatch[] }) {
  const t = useTranslations("Admin.batches");
  const cell = "border-b border-admin-line px-3 py-3 align-top";
  return (
    // Focusable so the keyboard can scroll the table on narrow screens.
    <div
      role="region"
      aria-label={t("list.tableLabel")}
      tabIndex={0}
      className={cn(
        ADMIN_PANEL,
        "overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
      )}
    >
      <table className="w-full min-w-[760px] border-collapse text-[13px]">
        <caption className="sr-only">{t("list.tableLabel")}</caption>
        <thead>
          <tr>
            {(["batch", "dates", "trainers", "status", "capacity", "deadline"] as const).map(
              (key) => (
                <th
                  key={key}
                  scope="col"
                  className="border-b border-admin-border px-3 py-3 text-left text-[11px] font-bold tracking-[0.8px] text-admin-muted uppercase"
                >
                  {t(`list.columns.${key}`)}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id}>
              <td className={cell}>
                <NextLink
                  href={`/admin/batches/${encodeURIComponent(b.id)}`}
                  className={cn(LINK, "font-mono whitespace-nowrap")}
                >
                  {b.code}
                </NextLink>
                <span className="mt-0.5 block">{b.courseTitle}</span>
              </td>
              <td className={cn(cell, "whitespace-nowrap")}>
                {formatDay(b.startsAt)}
                <span className="block text-admin-muted">
                  {t("list.until", { date: formatDay(b.endsAt) })}
                </span>
              </td>
              <td className={cell}>
                {b.trainers.length ? b.trainers.map((tr) => tr.name).join(", ") : t("noTrainer")}
              </td>
              <td className={cell}>
                <BatchBadge status={b.status} />
              </td>
              <td className={cn(cell, "w-[190px]")}>
                <CapacityBar batch={b} />
              </td>
              <td className={cn(cell, "whitespace-nowrap")}>{formatDay(b.deadline)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
