import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

// Text wordmark until an official logo file is supplied (T1.4).
export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const t = useTranslations("Nav");

  return (
    <Link
      href="/"
      aria-label={t("home")}
      className={cn(
        "inline-flex flex-col items-center rounded-md leading-none text-brand-section-from focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <span
        className={cn(
          "font-extrabold tracking-[-0.02em]",
          size === "lg" ? "text-3xl" : "text-lg sm:text-xl",
        )}
      >
        {siteConfig.brand.wordmark}
      </span>
      <span
        className={cn(
          "font-bold tracking-[0.2em]",
          size === "lg" ? "mt-1 text-xs" : "mt-0.5 text-[0.55rem]",
        )}
      >
        {siteConfig.brand.sub}
      </span>
    </Link>
  );
}
