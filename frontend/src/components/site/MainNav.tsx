"use client";

import { useTranslations } from "next-intl";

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

import { isActive, isGroup, mainNav } from "./nav-items";

const itemClass =
  "inline-flex h-10 items-center rounded-full px-4 text-[0.95rem] font-semibold text-foreground transition-colors hover:bg-white/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";
const activeClass = "bg-white text-brand shadow-[0_2px_8px_-2px_rgb(37_36_34/0.12)]";

// Desktop navigation (lg and up). Dropdowns follow the prototype's Training menu.
export function MainNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <NavigationMenu viewport={false} aria-label={t("mainNav")}>
      <NavigationMenuList className="gap-0.5 rounded-full bg-nav-pill p-1">
        {mainNav.map((entry) =>
          isGroup(entry) ? (
            <NavigationMenuItem key={entry.key}>
              <NavigationMenuTrigger
                className={cn(
                  itemClass,
                  "w-auto gap-0.5 bg-transparent data-open:bg-white data-open:text-brand data-open:hover:bg-white data-open:focus:bg-white",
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
          ) : (
            <NavigationMenuItem key={entry.key}>
              <NavigationMenuLink asChild>
                <Link
                  href={entry.href}
                  aria-current={isActive(pathname, [entry.href]) ? "page" : undefined}
                  className={cn(itemClass, isActive(pathname, [entry.href]) && activeClass)}
                >
                  {t(entry.key)}
                </Link>
              </NavigationMenuLink>
            </NavigationMenuItem>
          ),
        )}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
