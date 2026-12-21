"use client";

import { ExternalLinkIcon, LogOutIcon, MenuIcon, ShieldAlertIcon, XIcon } from "lucide-react";
import Image from "next/image";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSession } from "@/lib/auth/session";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

import {
  activeNavItem,
  canAccessAdminPath,
  isStaffRole,
  visibleNavItems,
  type StaffRole,
} from "../nav";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

function CenteredCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        {children}
      </div>
    </div>
  );
}

function SidebarContent({
  role,
  pathname,
  onNavigate,
}: {
  role: StaffRole;
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("Admin");
  const { user, logout } = useSession();
  const items = visibleNavItems(role);
  const activeItem = activeNavItem(pathname);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 px-5 pt-6 pb-5">
        <div>
          <NextLink
            href="/admin"
            onClick={onNavigate}
            aria-label={`${siteConfig.brand.wordmark} ${siteConfig.brand.sub}`}
            className="inline-flex items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-white/50"
          >
            <Image
              src="/academylogo.png"
              alt=""
              width={7087}
              height={1302}
              priority
              sizes="174px"
              className="h-8 w-auto"
            />
          </NextLink>
          <span className="mt-3 flex w-fit rounded-full bg-brand px-2.5 py-0.5 text-[0.65rem] font-bold tracking-[0.14em] text-white uppercase">
            {t("brand")}
          </span>
        </div>
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label={t("closeMenu")}
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-white/50"
          >
            <XIcon aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </div>

      <nav aria-label={t("navLabel")} className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="flex flex-col gap-1">
          {items.map(({ key, href, Icon }) => {
            const active = activeItem?.key === key;
            return (
              <li key={key}>
                <NextLink
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-white/50",
                    active
                      ? "bg-white text-charcoal shadow-xs"
                      : "text-white/70 hover:bg-white/8 hover:text-white",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {t(`nav.${key}`)}
                </NextLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-4">
        {user ? (
          <div className="flex items-center gap-3 px-2 pb-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white"
            >
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{user.name}</p>
              <p className="truncate text-xs text-white/60">
                {t(`roles.${role}`)} · {user.email}
              </p>
            </div>
          </div>
        ) : null}
        <div className="flex flex-col gap-1">
          <NextLink
            href="/en"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-white/70 outline-none hover:bg-white/8 hover:text-white focus-visible:ring-3 focus-visible:ring-white/50"
          >
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
            {t("viewSite")}
          </NextLink>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-white/70 outline-none hover:bg-white/8 hover:text-white focus-visible:ring-3 focus-visible:ring-white/50"
          >
            <LogOutIcon aria-hidden="true" className="size-4" />
            {t("logout")}
          </button>
        </div>
      </div>
    </div>
  );
}

// T5.1: admin portal frame (English only). Shows the sidebar by role, stops students and
// Coordinators from opening admin-only pages, and handles loading and signed-out states.
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Admin");
  const { status, user, logout } = useSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-svh items-center justify-center text-sm text-muted-foreground"
      >
        {t("loading")}
      </div>
    );
  }

  if (status === "signed-out" || !user) {
    return (
      <CenteredCard>
        <h1 className="text-2xl font-extrabold">{t("signedOut.title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("signedOut.text")}</p>
        <Button asChild className="mt-6">
          <NextLink href="/en/login?next=%2Fadmin">{t("signedOut.action")}</NextLink>
        </Button>
      </CenteredCard>
    );
  }

  if (!isStaffRole(user.role)) {
    return (
      <CenteredCard>
        <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-brand-deep" />
        <h1 className="mt-4 text-2xl font-extrabold">{t("denied.title")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("denied.text")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <NextLink href="/en/account">{t("denied.account")}</NextLink>
          </Button>
          <Button asChild variant="outline">
            <NextLink href="/en">{t("denied.home")}</NextLink>
          </Button>
        </div>
      </CenteredCard>
    );
  }

  const role = user.role;
  const activeItem = activeNavItem(pathname);
  const sectionLabel = activeItem ? t(`nav.${activeItem.key}`) : t("brand");
  const pathAllowed = canAccessAdminPath(role, pathname);

  return (
    <div className="min-h-svh bg-[#f6f7f4]">
      <a
        href="#main-content"
        className="sr-only rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50"
      >
        {t("skipToContent")}
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-charcoal lg:flex">
        <SidebarContent role={role} pathname={pathname} />
      </aside>

      <div className="flex min-h-svh flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-white/95 px-4 backdrop-blur md:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
                <MenuIcon className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              showCloseButton={false}
              className="w-72 gap-0 border-0 bg-charcoal p-0 text-white sm:max-w-xs"
            >
              <SheetTitle className="sr-only">{t("menuTitle")}</SheetTitle>
              <SheetDescription className="sr-only">{t("navLabel")}</SheetDescription>
              <SidebarContent
                role={role}
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <span className="eyebrow hidden text-muted-foreground sm:inline">{t("brand")}</span>
          <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">
            /
          </span>
          <span className="truncate text-sm font-bold">{sectionLabel}</span>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 md:flex">
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full bg-brand-deep text-[0.65rem] font-bold text-white"
              >
                {initials(user.name)}
              </span>
              <span className="flex flex-col leading-tight">
                <span className="max-w-36 truncate text-xs font-bold">{user.name}</span>
                <span className="text-[0.65rem] text-muted-foreground">{t(`roles.${role}`)}</span>
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void logout()}
              aria-label={t("logout")}
              className="px-2.5"
            >
              <LogOutIcon aria-hidden="true" />
              <span className="hidden sm:inline">{t("logout")}</span>
            </Button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 md:p-6 lg:p-8">
          {pathAllowed ? (
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          ) : (
            <div className="mx-auto w-full max-w-xl">
              <CenteredCard>
                <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-brand-deep" />
                <h1 className="mt-4 text-2xl font-extrabold">{t("pageDenied.title")}</h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {t("pageDenied.text")}
                </p>
                <Button asChild className="mt-6">
                  <NextLink href="/admin">{t("pageDenied.back")}</NextLink>
                </Button>
              </CenteredCard>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
