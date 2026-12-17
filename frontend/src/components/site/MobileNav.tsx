"use client";

import { MenuIcon, UserIcon, XIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { HeaderSearch } from "./HeaderSearch";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { currentLink, isActive, isGroup, isLink, mainNav } from "./nav-items";

// Navigation below lg: a full-height sheet with every link visible (no nested menus on touch).
// `account` replaces the Login button (the member header passes its account link).
export function MobileNav({ account }: { account?: ReactNode }) {
  const t = useTranslations("Nav");

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
          <MenuIcon className="size-6" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto bg-background sm:max-w-sm"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <SheetTitle className="eyebrow">{t("menuTitle")}</SheetTitle>
          <SheetDescription className="sr-only">{t("mainNav")}</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("closeMenu")}>
              <XIcon className="size-6" />
            </Button>
          </SheetClose>
        </div>

        <div className="px-5 pt-5">
          <HeaderSearch id="mobile-q" />
        </div>

        <Suspense fallback={<MobileLinks search="" />}>
          <MobileLinksWithQuery />
        </Suspense>

        <div className="mt-auto flex flex-col gap-4 border-t border-border px-5 py-6">
          <LocaleSwitcher />
          <SheetClose asChild>
            {account ?? (
              <Button asChild size="lg">
                <Link href="/login">
                  <UserIcon data-icon="inline-start" />
                  {t("login")}
                </Link>
              </Button>
            )}
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Reading the query string needs Suspense under cacheComponents (see LocaleSwitcher).
function MobileLinksWithQuery() {
  return <MobileLinks search={useSearchParams().toString()} />;
}

const linkClass = (active: boolean) =>
  cn(
    "block rounded-xl px-3 py-2.5 text-base font-semibold hover:bg-cream focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
    active ? "text-brand" : "text-foreground",
  );

function MobileLinks({ search }: { search: string }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <nav aria-label={t("mainNav")} className="flex flex-col gap-6 px-3 py-6">
      {mainNav.filter(isGroup).map((group) => {
        const current = currentLink(group.links, pathname, search);
        return (
          <div key={group.key}>
            <p id={`mobile-nav-${group.key}`} className="eyebrow px-3 pb-2 text-muted-foreground">
              {t(group.key)}
            </p>
            <ul aria-labelledby={`mobile-nav-${group.key}`}>
              {group.links.map((link) => (
                <li key={link.key}>
                  <SheetClose asChild>
                    <Link
                      href={link.href}
                      aria-current={link === current ? "page" : undefined}
                      className={linkClass(link === current)}
                    >
                      {t(link.key)}
                    </Link>
                  </SheetClose>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <ul className="border-t border-border pt-4">
        {mainNav.filter(isLink).map((entry) => {
          const active = isActive(pathname, [entry.href]);
          return (
            <li key={entry.key}>
              <SheetClose asChild>
                <Link
                  href={entry.href}
                  aria-current={active ? "page" : undefined}
                  className={linkClass(active)}
                >
                  {t(entry.key)}
                </Link>
              </SheetClose>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
