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

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "photo",
          header: tTrainers("columns.photo"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => <TrainerAvatar trainer={row.original} className="size-10" />,
        }),
        columnHelper.accessor("id", {
          header: tTrainers("columns.id"),
          cell: (info) => (
            <span className="font-mono text-sm font-semibold whitespace-nowrap">
              {info.getValue()}
            </span>
          ),
        }),
        columnHelper.accessor("name", {
          header: tTrainers("columns.name"),
          cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
        }),
        columnHelper.accessor("category", { header: tTrainers("columns.category") }),
        columnHelper.accessor("role", { header: tTrainers("columns.role") }),
        columnHelper.display({
          id: "actions",
          header: tTrainers("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => (
            <Button asChild variant="secondary" size="xs">
              <NextLink
                href={`/admin/trainers/${encodeURIComponent(row.original.id)}`}
                aria-label={tTrainers("openLabel", { name: row.original.name })}
              >
                {tTrainers("open")}
              </NextLink>
            </Button>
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
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{t("brand")}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
            {t("nav.trainers")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {t("sections.trainers")}
          </p>
        </div>
        <Button asChild>
          <NextLink href="/admin/trainers/new">
            <PlusIcon aria-hidden="true" />
            {tTrainers("add")}
          </NextLink>
        </Button>
      </div>

      {deleted && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tTrainers("deleted", deleted)}
        </p>
      )}

      {state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tTrainers("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tTrainers("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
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
          data={state.status === "ready" ? state.trainers : []}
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
