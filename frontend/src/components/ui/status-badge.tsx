import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE: Record<StatusTone, string> = {
  neutral: "bg-secondary text-muted-foreground",
  success: "bg-status-open-soft text-status-open",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-brand/10 text-brand-deep",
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
