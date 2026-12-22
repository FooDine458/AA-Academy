"use client";

import { LogOutIcon, UserIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SheetClose } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

function Avatar({ name, small }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-deep font-bold text-white ${small ? "size-7 text-[0.65rem]" : "size-9 text-xs"}`}
    >
      {initials(name)}
    </span>
  );
}

function LoginButton({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  return (
    <Button asChild size="lg" className={className}>
      <Link href="/login">
        <UserIcon data-icon="inline-start" />
        {t("login")}
      </Link>
    </Button>
  );
}

// T4.4: Login for visitors; a menu with the account pages and Log out once signed in.
export function AccountMenu() {
  const t = useTranslations("Nav");
  const { status, user, logout } = useSession();

  // Same width as the Login button while /auth/me answers, so the header does not jump.
  if (status === "loading") return <div aria-hidden className="hidden h-12 w-[7.5rem] md:block" />;
  if (status !== "signed-in") return <LoginButton className="hidden md:inline-flex" />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hidden items-center gap-3 rounded-full border border-border p-1.5 pr-4 outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring md:flex">
        <Avatar name={user.name} />
        <span className="flex flex-col text-left leading-tight">
          <span className="max-w-40 truncate text-sm font-bold">{user.name}</span>
          <span className="text-xs text-muted-foreground">
            {t(user.role === "student" ? "myAccount" : "adminPortal")}
          </span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52 rounded-xl p-1.5">
        {user.role === "student" ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/account">{t("myAccount")}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/account/enrollments">{t("myEnrollments")}</Link>
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem asChild>
            <NextLink href="/admin">{t("adminPortal")}</NextLink>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOutIcon />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Bottom of the mobile menu: Login, or My account and Log out. */
export function MobileAccount() {
  const t = useTranslations("Nav");
  const { status, user, logout } = useSession();

  if (status !== "signed-in") {
    return (
      <SheetClose asChild>
        <LoginButton />
      </SheetClose>
    );
  }
  return (
    <>
      <SheetClose asChild>
        <Button asChild size="lg" variant="secondary">
          {user.role === "student" ? (
            <Link href="/account">
              <Avatar name={user.name} small />
              {t("myAccount")} · {user.name}
            </Link>
          ) : (
            <NextLink href="/admin">
              <Avatar name={user.name} small />
              {t("adminPortal")} · {user.name}
            </NextLink>
          )}
        </Button>
      </SheetClose>
      <Button size="lg" variant="outline" onClick={() => void logout()}>
        <LogOutIcon data-icon="inline-start" />
        {t("logout")}
      </Button>
    </>
  );
}
