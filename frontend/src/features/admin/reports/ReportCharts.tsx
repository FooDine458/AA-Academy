"use client";

import { useTranslations } from "next-intl";

import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import type { AdminReportCategoryRow, AdminReportPeriodRow } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import type { ReportGroupBy } from "./compute";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Phnom_Penh",
});

export function formatPeriodLabel(period: string, groupBy: ReportGroupBy) {
  const iso = groupBy === "day" ? `${period}T00:00:00+07:00` : `${period}-01T00:00:00+07:00`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return period;
  return (groupBy === "day" ? dayFormatter : monthFormatter).format(date);
}

/** Paired SVG column chart for registrations and new students per period. */
export function PeriodChart({
  rows,
  groupBy,
}: {
  rows: AdminReportPeriodRow[];
  groupBy: ReportGroupBy;
}) {
  const t = useTranslations("Admin.reports.period");

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("empty")}
      </p>
    );
  }

  const rawMax = Math.max(1, ...rows.flatMap((r) => [r.registrations, r.newStudents]));
  const step = Math.max(1, Math.ceil(rawMax / 4));
  const yMax = step * 4;
  const ticks = [0, step, step * 2, step * 3, yMax];

  const padLeft = 36;
  const padRight = 16;
  const padTop = 22;
  const padBottom = 30;
  const chartHeight = 168;
  const groupWidth = Math.max(68, Math.min(112, Math.floor(580 / rows.length)));
  const svgWidth = Math.max(320, padLeft + padRight + rows.length * groupWidth);
  const svgHeight = padTop + chartHeight + padBottom;
  const barWidth = Math.min(20, Math.floor((groupWidth - 22) / 2));

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-xs bg-brand" />
          {t("legendRegistrations")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-xs bg-cat-law" />
          {t("legendNewStudents")}
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <svg
          role="img"
          aria-label={t("chartLabel")}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-56 w-full min-w-[20rem]"
          style={{ minWidth: `${svgWidth}px` }}
        >
          {ticks.map((tick) => {
            const y = padTop + chartHeight - (tick / yMax) * chartHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={svgWidth - padRight}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="var(--muted-foreground)"
                >
                  {tick}
                </text>
              </g>
            );
          })}
          {rows.map((row, index) => {
            const centerX = padLeft + index * groupWidth + groupWidth / 2;
            const regH = (row.registrations / yMax) * chartHeight;
            const stuH = (row.newStudents / yMax) * chartHeight;
            const regX = centerX - barWidth - 2;
            const stuX = centerX + 2;
            const regY = padTop + chartHeight - regH;
            const stuY = padTop + chartHeight - stuH;
            const label = formatPeriodLabel(row.period, groupBy);
            return (
              <g key={row.period}>
                <title>
                  {`${label}: ${row.registrations} ${t("legendRegistrations")}, ${row.newStudents} ${t("legendNewStudents")}`}
                </title>
                <rect
                  x={regX}
                  y={regY}
                  width={barWidth}
                  height={Math.max(regH, row.registrations > 0 ? 2 : 0)}
                  rx={3}
                  fill="var(--brand)"
                />
                {row.registrations > 0 && (
                  <text
                    x={regX + barWidth / 2}
                    y={regY - 5}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    {row.registrations}
                  </text>
                )}
                <rect
                  x={stuX}
                  y={stuY}
                  width={barWidth}
                  height={Math.max(stuH, row.newStudents > 0 ? 2 : 0)}
                  rx={3}
                  fill="var(--cat-law)"
                />
                {row.newStudents > 0 && (
                  <text
                    x={stuX + barWidth / 2}
                    y={stuY - 5}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    {row.newStudents}
                  </text>
                )}
                <text
                  x={centerX}
                  y={padTop + chartHeight + 18}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--muted-foreground)"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="sr-only">{t("chartCaption")}</figcaption>
    </figure>
  );
}

/** Category-colored horizontal bar chart for registrations by category. */
export function CategoryChart({
  rows,
  total,
}: {
  rows: AdminReportCategoryRow[];
  total: number;
}) {
  const t = useTranslations("Admin.reports.category");

  if (total === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        {t("empty")}
      </p>
    );
  }

  const max = Math.max(1, ...rows.map((r) => r.registrations));

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const style = CATEGORY_STYLE[row.category];
          const pct = Math.round((row.registrations / total) * 100);
          const width = row.registrations > 0 ? Math.max(4, (row.registrations / max) * 100) : 0;
          return (
            <div
              key={row.category}
              className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 text-sm"
            >
              <span
                className={cn(
                  "inline-flex justify-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                  style.soft,
                  style.text,
                )}
              >
                {row.category}
              </span>
              <div className="h-3 overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn("h-full rounded-full transition-all", style.cover)}
                  style={{ width: `${width}%` }}
                />
              </div>
              <span className="min-w-16 text-right text-xs font-semibold tabular-nums text-foreground">
                {row.registrations} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">{t("chartCaption")}</figcaption>
    </figure>
  );
}

/** Compact seat fill-rate progress bar inside the offerings table. */
export function FillRateBar({ fillRate }: { fillRate: number }) {
  const width = Math.min(100, Math.max(0, fillRate));
  const tone =
    fillRate >= 100 ? "bg-brand" : fillRate >= 75 ? "bg-amber-500" : "bg-status-open";
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${width}%` }} />
      </div>
      <span className="font-semibold tabular-nums whitespace-nowrap">{fillRate}%</span>
    </div>
  );
}
