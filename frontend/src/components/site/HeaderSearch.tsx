"use client";

import { SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getPathname } from "@/i18n/navigation";

// Header search (T3.6): a plain GET form to the catalog, so /courses?q= stays the one search page.
export function HeaderSearch() {
  const t = useTranslations("Nav");
  const locale = useLocale();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("search")}>
          <SearchIcon className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="top" className="bg-background px-4 pt-6 pb-8">
        <div className="container-site max-w-3xl px-0">
          <SheetTitle className="eyebrow text-brand-deep">{t("searchTitle")}</SheetTitle>
          <SheetDescription className="sr-only">{t("searchPlaceholder")}</SheetDescription>
          <form
            method="get"
            action={getPathname({ locale, href: "/courses" })}
            role="search"
            className="mt-4 flex gap-2"
          >
            <label htmlFor="header-q" className="sr-only">
              {t("searchLabel")}
            </label>
            <div className="relative min-w-0 grow">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-[18px] size-[18px] -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="header-q"
                type="search"
                name="q"
                autoFocus
                placeholder={t("searchPlaceholder")}
                className="h-[54px] w-full rounded-full border border-[#DDD8D0] bg-card pr-5 pl-12 text-[15px] outline-none focus-visible:ring-3 focus-visible:ring-ring"
              />
            </div>
            <Button type="submit" size="lg" className="h-[54px] px-6">
              {t("searchButton")}
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
