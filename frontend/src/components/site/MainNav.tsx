"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { currentLink, isActive, isGroup, mainNav } from "./nav-items";

const itemClass =
  "inline-flex h-10 items-center rounded-full px-4 text-[0.95rem] font-semibold text-foreground transition-colors hover:bg-white/70 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none";
const activeClass = "bg-white text-brand-deep shadow-[0_2px_8px_-2px_rgb(37_36_34/0.12)]";

// Desktop navigation (lg and up). Dropdowns follow the prototype's Training menu.
export function MainNav() {
  return (
    <Suspense fallback={<MainNavLinks search="" />}>
      <MainNavWithQuery />
    </Suspense>
  );
}

// Reading the query string needs Suspense under cacheComponents (see LocaleSwitcher).
function MainNavWithQuery() {
  return <MainNavLinks search={useSearchParams().toString()} />;
}

function MainNavLinks({ search }: { search: string }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <NavigationMenu viewport={false} aria-label={t("mainNav")}>
      <NavigationMenuList className="gap-0.5 rounded-full bg-nav-pill p-1">
        {mainNav.map((entry) => {
          if (!isGroup(entry)) {
            const active = isActive(pathname, [entry.href]);
            return (
              <NavigationMenuItem key={entry.key}>
                <NavigationMenuLink asChild>
                  <Link
                    href={entry.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(itemClass, active && activeClass)}
                  >
                    {t(entry.key)}
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            );
          }
          const current = currentLink(entry.links, pathname, search);
          return (
            <NavigationMenuItem key={entry.key}>
              <NavigationMenuTrigger
                className={cn(
                  itemClass,
                  "w-auto gap-0.5 bg-transparent data-open:bg-white data-open:text-brand-deep data-open:hover:bg-white data-open:focus:bg-white",
                  isActive(pathname, entry.activePrefixes) && activeClass,
                )}
              >
                {t(entry.key)}
              </NavigationMenuTrigger>
              <NavigationMenuContent className="mt-3! min-w-60 rounded-2xl! border border-border/60 bg-card p-2! shadow-[0_24px_48px_-16px_rgb(37_36_34/0.25)]! ring-0!">
                <ul className="flex flex-col">
                  {entry.links.map((link) => (
                    <li key={link.key}>
                      <NavigationMenuLink asChild>
                        <Link
                          href={link.href}
                          aria-current={link === current ? "page" : undefined}
                          className="block rounded-xl px-4 py-2.5 text-[0.95rem] font-semibold text-foreground hover:bg-cream focus:bg-cream"
                        >
                          {t(link.key)}
                        </Link>
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          );
        })}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
