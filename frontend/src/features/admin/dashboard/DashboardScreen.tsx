"use client";

import { AlertTriangleIcon, ArrowRightIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { FillRateBar } from "@/features/admin/reports/ReportCharts";
import { RegistrationStatusBadge } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  getAdminDashboard,
  type AdminDashboard,
  type AdminDashboardCounts,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; dashboard: AdminDashboard };

const enrolledFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Phnom_Penh",
});

const formatEnrolled = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : enrolledFormatter.format(date);
};

// T5.11: admin dashboard (GET /api/admin/dashboard). Admins and Coordinators.
export function DashboardScreen() {
  const t = useTranslations("Admin");
  const tDash = useTranslations("Admin.dashboard");
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = String(attempt);
  const state = loaded?.key === requestKey ? loaded : { status: "loading" as const };

  useEffect(() => {
    let active = true;
    getAdminDashboard().then(
      (dashboard) => {
        if (active) setLoaded({ key: requestKey, status: "ready", dashboard });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep loading until then.
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <p className="eyebrow text-brand-deep">{t("brand")}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
          {t("nav.dashboard")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {t("sections.dashboard")}
        </p>
      </div>

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tDash("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tDash("loadErrorText")}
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
            {tDash("retry")}
          </Button>
        </div>
      ) : state.status === "loading" ? (
        <div role="status" aria-label={tDash("loading")} className="flex flex-col gap-6">
          <div className="grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl bg-secondary" />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-secondary" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <CountCard
              title={tDash("today.title")}
              lead={tDash("today.lead")}
              counts={state.dashboard.today}
              labels={{
                registrations: tDash("registrations"),
                confirmed: tDash("confirmed"),
                pending: tDash("pending"),
                cancelled: tDash("cancelled"),
                newStudents: tDash("newStudents"),
              }}
            />
            <CountCard
              title={tDash("thisMonth.title")}
              lead={tDash("thisMonth.lead")}
              counts={state.dashboard.thisMonth}
              labels={{
                registrations: tDash("registrations"),
                confirmed: tDash("confirmed"),
                pending: tDash("pending"),
                cancelled: tDash("cancelled"),
                newStudents: tDash("newStudents"),
              }}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold">{tDash("latest.title")}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{tDash("latest.lead")}</p>
                </div>
                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <NextLink href="/admin/registrations">
                    {tDash("latest.viewAll")}
                    <ArrowRightIcon aria-hidden="true" />
                  </NextLink>
                </Button>
              </div>

              {state.dashboard.latestRegistrations.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                  {tDash("latest.empty")}
                </p>
              ) : (
                <ul className="flex flex-1 flex-col divide-y divide-border">
                  {state.dashboard.latestRegistrations.map((r) => (
                    <li
                      key={r.reference}
                      className="flex flex-1 flex-col justify-center gap-1 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <NextLink
                            href={`/admin/registrations/${encodeURIComponent(r.reference)}`}
                            className="font-mono text-xs font-semibold underline underline-offset-2 hover:text-brand-deep"
                          >
                            {r.reference}
                          </NextLink>
                          <RegistrationStatusBadge status={r.status} />
                        </div>
                        <span className="text-xs whitespace-nowrap text-muted-foreground">
                          {formatEnrolled(r.enrolledAt)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold">{r.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <span className="font-mono font-semibold">{r.courseCode}</span>{" "}
                        {r.courseTitle}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold">{tDash("closing.title")}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{tDash("closing.lead")}</p>
                </div>
                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <NextLink href="/admin/courses">
                    {tDash("closing.viewAll")}
                    <ArrowRightIcon aria-hidden="true" />
                  </NextLink>
                </Button>
              </div>

              {state.dashboard.closingSoon.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                  {tDash("closing.empty")}
                </p>
              ) : (
                <ul className="flex flex-1 flex-col divide-y divide-border">
                  {state.dashboard.closingSoon.map((c) => {
                    const style = CATEGORY_STYLE[c.category];
                    return (
                      <li
                        key={c.id}
                        className="flex flex-1 flex-col justify-center gap-2.5 py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[0.65rem] font-bold",
                                  style.soft,
                                  style.text,
                                )}
                              >
                                {c.category}
                              </span>
                              <NextLink
                                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                                className="font-mono text-xs font-semibold underline underline-offset-2 hover:text-brand-deep"
                              >
                                {c.code}
                              </NextLink>
                            </div>
                            <p className="mt-1 text-sm font-semibold">{c.title}</p>
                          </div>
                          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground">
                            {tDash("closing.closes", { date: formatCourseDate(c.deadline) })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                          <div className="flex items-center gap-2.5">
                            <FillRateBar fillRate={c.fillRate} />
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {tDash("closing.seats", {
                                confirmed: c.confirmedSeats,
                                capacity: c.capacity,
                              })}
                            </span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {tDash("closing.starts", { date: formatCourseDate(c.startsAt) })}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function CountCard({
  title,
  lead,
  counts,
  labels,
}: {
  title: string;
  lead: string;
  counts: AdminDashboardCounts;
  labels: {
    registrations: string;
    confirmed: string;
    pending: string;
    cancelled: string;
    newStudents: string;
  };
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{lead}</p>
      </div>
      <p className="mt-4 text-4xl font-extrabold tracking-tight tabular-nums">
        {counts.registrations}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{labels.registrations}</p>
      <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
          <dt className="text-xs font-semibold text-muted-foreground">{labels.confirmed}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums text-status-open">
            {counts.confirmed}
          </dd>
        </div>
        <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
          <dt className="text-xs font-semibold text-muted-foreground">{labels.pending}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums text-amber-700">
            {counts.pending}
          </dd>
        </div>
        <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
          <dt className="text-xs font-semibold text-muted-foreground">{labels.cancelled}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums text-muted-foreground">
            {counts.cancelled}
          </dd>
        </div>
        <div className="rounded-xl bg-secondary/60 px-3 py-2.5">
          <dt className="text-xs font-semibold text-muted-foreground">{labels.newStudents}</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums text-brand-deep">
            {counts.newStudents}
          </dd>
        </div>
      </dl>
    </div>
  );
}
