"use client";

import { AlertTriangleIcon, CheckCircle2Icon, PlusIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  getAdminCourses,
  getAdminTrainers,
  type AdminCourse,
  type AdminTrainer,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
} from "../components/AdminPage";
import { TrainerAvatar } from "./TrainerAvatar";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; trainers: AdminTrainer[] };

const columnHelper = adminTable.createAppColumnHelper<AdminTrainer>();

// T5.5: trainer list for Admins and Coordinators (GET /api/admin/trainers).
// `deleted` comes from the editor after a delete.
export function TrainersScreen({ deleted }: { deleted?: { id: string; name: string } }) {
  const t = useTranslations("Admin");
  const tTrainers = useTranslations("Admin.trainers");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getAdminTrainers(), getAdminCourses()]).then(
      ([{ trainers }, { courses }]) => {
        if (!active) return;
        const now = Date.now();
        setCourses(courses.filter((c) => c.status !== "archived" && Date.parse(c.endsAt) >= now));
        setState({ status: "ready", trainers });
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

  const trainers = useMemo(() => (state.status === "ready" ? state.trainers : []), [state]);
  const assigned = courses.filter((c) => c.trainerId).length;

  // Cards replace the table body; the columns still drive search and the loading and empty rows.
  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", { header: tTrainers("columns.name") }),
        columnHelper.accessor("id", { header: tTrainers("columns.id") }),
        columnHelper.accessor("category", { header: tTrainers("columns.category") }),
        columnHelper.accessor("role", { header: tTrainers("columns.role") }),
      ]),
    [tTrainers],
  );

  const csvColumns = useMemo<CsvColumn<AdminTrainer>[]>(
    () => [
      { header: tTrainers("columns.id"), value: (tr) => tr.id },
      { header: tTrainers("columns.name"), value: (tr) => tr.name },
      { header: tTrainers("columns.category"), value: (tr) => tr.category },
      { header: tTrainers("columns.role"), value: (tr) => tr.role },
    ],
    [tTrainers],
  );

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.trainers")}
        subtitle={t("sections.trainers")}
        actions={
          <>
            {controls}
            <Button asChild className={ADMIN_BTN_PRIMARY}>
              <NextLink href="/admin/trainers/new">
                <PlusIcon aria-hidden="true" />
                {tTrainers("add")}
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
          {tTrainers("deleted", deleted)}
        </p>
      )}

      <div className="grid auto-cols-[minmax(160px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-0.5 lg:grid-flow-row lg:grid-cols-3">
        <AdminStatCard
          label={tTrainers("stats.total")}
          value={state.status === "loading" ? "—" : trainers.length}
          hint={tTrainers("stats.totalHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.assigned")}
          value={state.status === "loading" ? "—" : assigned}
          hint={tTrainers("stats.assignedHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.unassigned")}
          value={state.status === "loading" ? "—" : courses.length - assigned}
          hint={tTrainers("stats.unassignedHint")}
          tone="warn"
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
              <h2 className="text-lg font-bold">{tTrainers("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tTrainers("loadErrorText")}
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
            {tTrainers("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          header={header}
          renderCard={(trainer) => (
            <TrainerCard
              trainer={trainer}
              courses={courses.filter((c) => c.trainerId === trainer.id)}
            />
          )}
          aside={<NeedsTrainer courses={courses.filter((c) => !c.trainerId)} />}
          data={trainers}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tTrainers("caption")}
          searchPlaceholder={tTrainers("searchPlaceholder")}
          emptyMessage={tTrainers("empty")}
          exportFilename="trainers.csv"
          getRowId={(trainer) => trainer.id}
        />
      )}
    </section>
  );
}

function TrainerCard({ trainer, courses }: { trainer: AdminTrainer; courses: AdminCourse[] }) {
  const tTrainers = useTranslations("Admin.trainers");
  const style = CATEGORY_STYLE[trainer.category];
  return (
    <article className={cn(ADMIN_PANEL, "flex h-full flex-col px-6 py-5")}>
      <div className="flex items-center gap-3.5">
        <TrainerAvatar
          trainer={trainer}
          className={cn("size-13 rounded-lg text-[17px]", style.soft, style.text)}
        />
        <div className="min-w-0">
          <h2 className="text-[17px] leading-snug font-bold">{trainer.name}</h2>
          <p className="mt-0.5 font-mono text-[11px] text-admin-muted">{trainer.id}</p>
        </div>
        <span
          className={cn(
            "ml-auto rounded-full px-2.5 py-1 text-[11px] leading-none font-bold",
            style.soft,
            style.text,
          )}
        >
          {trainer.category}
        </span>
      </div>
      <p className="mt-3.5 text-[13px] leading-relaxed text-[#4c4944]">{trainer.expertise}</p>
      {courses.length > 0 ? (
        <ul aria-label={tTrainers("card.courses")} className="mt-3 flex flex-wrap gap-1.5">
          {courses.map((c) => (
            <li key={c.id}>
              <NextLink
                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                className={cn(
                  "block rounded-sm bg-admin-soft px-2 py-1 font-mono text-[11px] font-bold hover:underline",
                  CATEGORY_STYLE[c.category].text,
                )}
              >
                {c.code}
              </NextLink>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto pt-3.5">
        <div className="flex items-center justify-between gap-3 border-t border-admin-line pt-3 text-[12px] font-bold text-admin-brand">
          <NextLink
            href={`/admin/trainers/${encodeURIComponent(trainer.id)}`}
            aria-label={tTrainers("openLabel", { name: trainer.name })}
            className="hover:underline"
          >
            {tTrainers("card.edit")}
          </NextLink>
          <NextLink
            href={`/en/trainers/${encodeURIComponent(trainer.id)}`}
            className="hover:underline"
          >
            {tTrainers("card.publicProfile")}
          </NextLink>
        </div>
      </div>
    </article>
  );
}

function NeedsTrainer({ courses }: { courses: AdminCourse[] }) {
  const tTrainers = useTranslations("Admin.trainers");
  return (
    <>
      <h2 className="text-lg font-bold">{tTrainers("needs.title")}</h2>
      <p className="mt-1.5 text-[13px] text-admin-muted">
        {courses.length > 0 ? tTrainers("needs.lead") : tTrainers("needs.empty")}
      </p>
      <ul className="mt-3.5 flex flex-col gap-2.5">
        {courses.map((c) => (
          <li key={c.id} className="rounded-md border border-admin-border px-3.5 py-3">
            <p className="flex justify-between gap-2.5 text-[12px]">
              <span className={cn("font-mono font-bold", CATEGORY_STYLE[c.category].text)}>
                {c.code}
              </span>
              <span className="text-admin-muted">{formatCourseDate(c.startsAt)}</span>
            </p>
            <p className="mt-1 text-[13px] font-semibold">{c.title}</p>
            <Button asChild variant="outline" size="sm" className={cn("mt-2.5", ADMIN_BTN_OUTLINE)}>
              <NextLink
                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                aria-label={tTrainers("needs.assignLabel", { code: c.code })}
              >
                {tTrainers("needs.assign")}
              </NextLink>
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
