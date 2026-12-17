import { useTranslations } from "next-intl";

import { HeaderSearch } from "@/components/site/HeaderSearch";
import { Logo } from "@/components/site/Logo";
import { MainNav } from "@/components/site/MainNav";
import { MobileNav } from "@/components/site/MobileNav";
import { Button } from "@/components/ui/button";

import { member } from "../data";

// Prototype header for a logged-in member: the account chip replaces Login / Register.
// Below lg the shared mobile menu ends with "My account" instead of Login.
export function MemberHeader() {
  const t = useTranslations("Nav");
  const tm = useTranslations("MemberHome.header");

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6">
      <a
        href="#main-content"
        className="sr-only rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 rounded-2xl bg-white/95 pr-2 pl-4 shadow-[0_12px_32px_-12px_rgb(37_36_34/0.18)] backdrop-blur md:pr-3 md:pl-5">
        {/* Main nav sits beside the logo; search, language and login stay on the right. */}
        <div className="flex items-center gap-6">
          <Logo />
          <div className="hidden lg:block">
            <MainNav />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <HeaderSearch />
          <a
            href="#account"
            className="flex items-center gap-3 rounded-full border border-border py-1.5 pr-1.5 pl-1.5 sm:pr-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-full bg-brand-deep text-xs font-bold text-white"
            >
              {member.initials}
            </span>
            <span className="sr-only sm:not-sr-only sm:flex sm:flex-col sm:leading-tight">
              <span className="text-sm font-bold">{member.fullName}</span>
              <span className="hidden text-xs text-muted-foreground sm:block">
                {tm("myAccount")}
              </span>
            </span>
          </a>
          <MobileNav
            account={
              <Button asChild size="lg" variant="secondary">
                <a href="#account">
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-deep text-[0.65rem] font-bold text-white"
                  >
                    {member.initials}
                  </span>
                  {tm("myAccount")} · {member.fullName}
                </a>
              </Button>
            }
          />
        </div>
      </div>
    </header>
  );
}
