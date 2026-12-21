import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE: Record<StatusTone, string> = {
  neutral: "bg-[#efede8] text-[#5f5c56]",
  success: "bg-status-open-soft text-status-open",
  warning: "bg-admin-warn-bg text-admin-warn-text",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-[#e9e6fb] text-[#4b3bb5]",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
