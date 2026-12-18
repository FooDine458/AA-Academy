"use client";

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  PlusIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  Trash2Icon,
} from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/ui/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getStaffUsers, type AdminUser } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";

import { DeleteUserDialog } from "./DeleteUserDialog";
import { UserFormDialog } from "./UserFormDialog";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "forbidden" }
  | { status: "ready"; users: AdminUser[] };

const columnHelper = adminTable.createAppColumnHelper<AdminUser>();
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}

function RoleBadge({ role }: { role: AdminUser["role"] }) {
  const t = useTranslations("Admin.roles");
  return (
    <span
      className={
        role === "admin"
          ? "inline-flex rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-bold text-brand-deep"
          : "inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-foreground"
      }
    >
      {t(role)}
    </span>
  );
}

// T5.2: Admin-only staff accounts screen. Lists staff from GET /api/admin/users, creates
// Coordinator or Admin accounts with POST /api/admin/users, and deletes other staff accounts
// with DELETE /api/admin/users/:id (an Admin cannot delete their own account).
export function UsersScreen() {
  const t = useTranslations("Admin");
  const tUsers = useTranslations("Admin.users");
  const session = useSession();
  const currentUserId = session.user?.id;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<AdminUser | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: "created" | "deleted";
    email: string;
  } | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    getStaffUsers().then(
      ({ users }) => {
        if (active) setState({ status: "ready", users });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (!active || errorStatus(e) === 401) return;
        setState({ status: errorStatus(e) === 403 ? "forbidden" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function handleCreated(user: AdminUser) {
    setState((current) =>
      current.status === "ready"
        ? { status: "ready", users: [user, ...current.users.filter((u) => u.id !== user.id)] }
        : current,
    );
    setStatusMessage({ kind: "created", email: user.email });
    setDialogOpen(false);
  }

  function handleDeleted(user: AdminUser) {
    setState((current) =>
      current.status === "ready"
        ? { status: "ready", users: current.users.filter((item) => item.id !== user.id) }
        : current,
    );
    setStatusMessage({ kind: "deleted", email: user.email });
    setDeletingUser(null);
  }

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", {
          header: tUsers("columns.name"),
          cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
        }),
        columnHelper.accessor("email", {
          header: tUsers("columns.email"),
        }),
        columnHelper.accessor("role", {
          header: tUsers("columns.role"),
          cell: (info) => <RoleBadge role={info.getValue()} />,
        }),
        columnHelper.accessor("createdAt", {
          header: tUsers("columns.created"),
          cell: (info) => (
            <span className="whitespace-nowrap text-muted-foreground">
              {formatDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tUsers("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => {
            const user = row.original;
            if (user.id === currentUserId) {
              return (
                <span className="text-xs font-semibold whitespace-nowrap text-muted-foreground">
                  {tUsers("delete.self")}
                </span>
              );
            }
            return (
              <Button
                type="button"
                variant="destructive"
                size="xs"
                aria-label={tUsers("delete.label", { name: user.name })}
                onClick={(event) => {
                  deleteTriggerRef.current = event.currentTarget;
                  setStatusMessage(null);
                  setDeletingUser(user);
                }}
              >
                <Trash2Icon aria-hidden="true" />
                {tUsers("delete.action")}
              </Button>
            );
          },
        }),
      ]),
    [currentUserId, tUsers],
  );

  const csvColumns = useMemo<CsvColumn<AdminUser>[]>(
    () => [
      { header: tUsers("columns.name"), value: (user) => user.name },
      { header: tUsers("columns.email"), value: (user) => user.email },
      { header: tUsers("columns.role"), value: (user) => t(`roles.${user.role}`) },
      { header: tUsers("columns.created"), value: (user) => formatDate(user.createdAt) },
    ],
    [t, tUsers],
  );

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{t("brand")}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
            {t("nav.users")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {t("sections.users")}
          </p>
        </div>
        <Button
          ref={addButtonRef}
          type="button"
          onClick={() => {
            setStatusMessage(null);
            setDialogOpen(true);
          }}
          disabled={state.status !== "ready"}
        >
          <PlusIcon aria-hidden="true" />
          {tUsers("add")}
        </Button>
      </div>

      {statusMessage && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {statusMessage.kind === "created"
            ? tUsers("created", { email: statusMessage.email })
            : tUsers("deleted", { email: statusMessage.email })}
        </p>
      )}

      {state.status === "forbidden" ? (
        <div className="mx-auto w-full max-w-xl">
          <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
            <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-brand-deep" />
            <h2 className="mt-4 text-2xl font-extrabold">{t("pageDenied.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {t("pageDenied.text")}
            </p>
            <Button asChild className="mt-6">
              <NextLink href="/admin">{t("pageDenied.back")}</NextLink>
            </Button>
          </div>
        </div>
      ) : state.status === "error" ? (
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">{tUsers("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {tUsers("loadErrorText")}
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" className="mt-5" onClick={retry}>
            <RefreshCwIcon aria-hidden="true" />
            {tUsers("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          data={state.status === "ready" ? state.users : []}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tUsers("caption")}
          searchPlaceholder={tUsers("searchPlaceholder")}
          emptyMessage={tUsers("empty")}
          exportFilename="staff-accounts.csv"
          getRowId={(user) => user.id}
        />
      )}

      {state.status === "ready" && (
        <>
          <UserFormDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onCreated={handleCreated}
            returnFocusRef={addButtonRef}
          />
          <DeleteUserDialog
            user={deletingUser}
            onOpenChange={(open) => {
              if (!open) setDeletingUser(null);
            }}
            onDeleted={handleDeleted}
            returnFocusRef={addButtonRef}
            triggerRef={deleteTriggerRef}
          />
        </>
      )}
    </section>
  );
}
