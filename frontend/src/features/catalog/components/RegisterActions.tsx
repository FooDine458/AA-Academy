"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import type { Course } from "../data";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

/** Register or waitlist button for one batch; visitors also get a login link that returns here. */
export function RegisterActions({
  code,
  status,
  loginHref,
}: {
  code: string;
  status: Course["status"];
  loginHref: string;
}) {
  const t = useTranslations("CourseDetail");
  const signedIn = useSession().status === "signed-in";

  if (status === "closed") {
    return (
      <p className="mt-5 rounded-full bg-muted py-3.5 text-center text-sm font-bold text-muted-foreground">
        {t("closed")}
      </p>
    );
  }
  return (
    <>
      <Link
        href={`/enroll?course=${code}`}
        className={cn(
          "mt-5 flex h-[50px] items-center justify-center rounded-full bg-primary text-[15px] font-bold text-white hover:bg-brand-deep",
          FOCUS,
        )}
      >
        {status === "waitlist"
          ? t("joinWaitlist")
          : signedIn
            ? t("registerSignedIn")
            : t("register")}
      </Link>
      {signedIn ? null : (
        <Link
          href={loginHref}
          className={cn(
            "mt-2.5 flex h-[46px] items-center justify-center rounded-full border border-foreground/15 text-sm font-semibold hover:bg-secondary",
            FOCUS,
          )}
        >
          {t("login")}
        </Link>
      )}
    </>
  );
}
