import { SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { getPathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Header search (T3.6), styled like the catalog's search box. A plain GET form to the
// catalog, so /courses?q= stays the one search page. `id` must be unique per instance.
export function HeaderSearch({ id, className }: { id: string; className?: string }) {
  const t = useTranslations("Nav");
  const locale = useLocale();

  return (
    <form
      method="get"
      action={getPathname({ locale, href: "/courses" })}
      role="search"
      className={cn("relative", className)}
    >
      <label htmlFor={id} className="sr-only">
        {t("searchLabel")}
      </label>
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground"
      />
      <input
        id={id}
        type="search"
        name="q"
        placeholder={t("searchPlaceholder")}
        className="h-11 w-full rounded-full border border-[#DDD8D0] bg-card pr-4 pl-11 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring"
      />
      <button type="submit" className="sr-only">
        {t("searchButton")}
      </button>
    </form>
  );
}

// 1024 to 1279 px: no room for the box beside the full nav, so link to the catalog's search box.
export function HeaderSearchLink({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  return (
    <Link
      href="/courses#catalog-q"
      aria-label={t("searchLabel")}
      className={cn(
        "size-10 items-center justify-center rounded-full hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <SearchIcon aria-hidden="true" className="size-5" />
    </Link>
  );
}
