"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { scrollToTop } from "./ScrollToTop";

// Official wordmark from /public (T1.4). Natural size is 7087x1302 (about 5.44:1).
const LOGO_WIDTH = 7087;
const LOGO_HEIGHT = 1302;

export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  const t = useTranslations("Nav");

  return (
    <Link
      href="/"
      aria-label={t("home")}
      // Next.js does not scroll when the link opens the page you are already on.
      onClick={(e) => {
        const newTab = e.metaKey || e.ctrlKey || e.shiftKey;
        if (!newTab && e.currentTarget.pathname === window.location.pathname) scrollToTop();
      }}
      className={cn(
        "inline-flex shrink-0 items-center rounded-md focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <Image
        src="/academylogo.png"
        alt=""
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority
        sizes={size === "lg" ? "240px" : "(max-width: 640px) 145px, 166px"}
        className={cn("w-auto", size === "lg" ? "h-12" : "h-7 sm:h-8")}
      />
    </Link>
  );
}
