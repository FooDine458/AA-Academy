"use client";

import { AlertTriangleIcon, CheckCircle2Icon, PlusIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminTrainers, type AdminTrainer } from "@/lib/api/client";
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
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminTrainers().then(
      ({ trainers }) => {
        if (active) setState({ status: "ready", trainers });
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
  const stats = useMemo(
    () => ({
      total: trainers.length,
      categories: new Set(trainers.map((trainer) => trainer.category)).size,
      withPhoto: trainers.filter((trainer) => Boolean(trainer.photoUrl)).length,
    }),
    [trainers],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", {
          header: tTrainers("columns.name"),
          cell: ({ row }) => (
            <div className="flex min-w-48 items-center gap-3">
              <TrainerAvatar trainer={row.original} className="size-10 rounded-full" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-admin-ink">{row.original.name}</p>
                <p className="mt-0.5 font-mono text-[11px] whitespace-nowrap text-admin-muted">
                  {row.original.id}
                </p>
              </div>
            </div>
          ),
        }),
        columnHelper.accessor("category", {
          header: tTrainers("columns.category"),
          cell: (info) => (
            <span className="inline-flex rounded-full bg-[#efede8] px-2.5 py-0.5 text-[11px] font-bold text-[#5f5c56]">
              {info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("role", {
          header: tTrainers("columns.role"),
          cell: (info) => (
            <span className="text-[12px] leading-snug text-admin-ink">{info.getValue()}</span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tTrainers("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <NextLink
              href={`/admin/trainers/${encodeURIComponent(row.original.id)}`}
              aria-label={tTrainers("openLabel", { name: row.original.name })}
              className="text-[12px] font-bold whitespace-nowrap text-admin-brand hover:underline"
            >
              {tTrainers("open")}
            </NextLink>
          ),
        }),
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

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.trainers")}
        subtitle={t("sections.trainers")}
        actions={
          <Button asChild className={ADMIN_BTN_PRIMARY}>
            <NextLink href="/admin/trainers/new">
              <PlusIcon aria-hidden="true" />
              {tTrainers("add")}
            </NextLink>
          </Button>
        }
      />

      {deleted && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tTrainers("deleted", deleted)}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-4">
        <AdminStatCard
          label={tTrainers("stats.total")}
          value={state.status === "loading" ? "—" : stats.total}
          hint={tTrainers("stats.totalHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.categories")}
          value={state.status === "loading" ? "—" : stats.categories}
          hint={tTrainers("stats.categoriesHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.withPhoto")}
          value={state.status === "loading" ? "—" : stats.withPhoto}
          hint={tTrainers("stats.withPhotoHint")}
        />
      </div>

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
