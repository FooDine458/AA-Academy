"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

/** Shared class strings so admin buttons read as the black/white rounded-xl controls in the design. */
export const ADMIN_BTN_PRIMARY =
  "rounded-xl bg-admin-ink text-white shadow-none hover:bg-black focus-visible:ring-admin-ink/25 focus-visible:ring-offset-0";
export const ADMIN_BTN_OUTLINE =
  "rounded-xl border-admin-border bg-white text-admin-ink shadow-none hover:border-[#d6d1c9] hover:bg-admin-soft focus-visible:ring-admin-ink/20 focus-visible:ring-offset-0";
export const ADMIN_PANEL = "rounded-2xl border border-admin-border bg-white";
export const ADMIN_CELL_LINK = "text-[13px] font-bold text-admin-brand hover:underline";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/** Staff avatar + name pill shown at the right of every admin page header. */
export function AdminUserChip() {
  const t = useTranslations("Admin");
  const { user } = useSession();
  if (!user) return null;
  return (
    <span className="inline-flex h-11 items-center gap-2.5 rounded-full border border-admin-border bg-white pr-4 pl-1.5">
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full bg-[#fbe7e5] text-[11px] font-bold text-admin-brand"
      >
        {initials(user.name)}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="max-w-36 truncate text-[13px] font-bold text-admin-ink">{user.name}</span>
        <span className="text-[11px] text-admin-muted">{t(`roles.${user.role}`)}</span>
      </span>
    </span>
  );
}

/** Page title row: big title, sample-data pill, subtitle, actions and the signed-in staff chip. */
export function AdminPageHeader({
  title,
  subtitle,
  actions,
  sample = true,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  sample?: boolean;
}) {
  const t = useTranslations("Admin");
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-[-0.025em] text-admin-ink">
            {title}
          </h1>
          {sample ? (
            <span className="rounded-md bg-admin-warn-bg px-2 py-0.5 text-[10px] font-bold tracking-wide text-admin-warn-text uppercase">
              {t("sampleData")}
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="mt-1 text-[13px] text-admin-muted">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <AdminUserChip />
      </div>
    </header>
  );
}

/** Compact metric card matching the four-column stat row in the admin design. */
export function AdminStatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "warn" | "success" | "muted";
}) {
  return (
    <div className={cn(ADMIN_PANEL, "min-w-0 p-5")}>
      <p className="text-[12px] font-medium text-admin-muted">{label}</p>
      <p
        className={cn(
          "mt-2.5 text-[28px] leading-none font-extrabold tracking-tight tabular-nums",
          tone === "warn" && "text-admin-warn-text",
          tone === "success" && "text-status-open",
          tone === "muted" && "text-admin-muted",
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-2.5 text-[11px] leading-snug text-admin-muted">{hint}</p> : null}
    </div>
  );
}

/** Rounded filter pill (black when active, white outlined otherwise). */
export function FilterPill({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[12px] font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
        active
          ? "border-admin-ink bg-admin-ink text-white"
          : "border-admin-border bg-white text-admin-ink hover:border-[#d6d1c9] hover:bg-admin-soft",
      )}
    >
      {children}
    </button>
  );
}
