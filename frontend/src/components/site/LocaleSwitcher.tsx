"use client";

import { GlobeIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const pillClass =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

// Full: every locale as a pill. Compact (header): one link to the other language.
export function LocaleSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const t = useTranslations("LocaleSwitcher");
  const current = useLocale();
  const pathname = usePathname();
  const locales = compact ? routing.locales.filter((l) => l !== current) : routing.locales;

  return (
    <nav aria-label={t("label")} className={cn("flex items-center gap-1 text-sm", className)}>
      {locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          lang={locale}
          hrefLang={locale}
          aria-current={locale === current ? "true" : undefined}
          className={cn(
            pillClass,
            locale === current ? "bg-nav-pill text-brand" : "text-muted-foreground",
          )}
        >
          {compact && <GlobeIcon className="size-4" aria-hidden="true" />}
          {t("locale", { locale })}
        </Link>
      ))}
    </nav>
  );
}
