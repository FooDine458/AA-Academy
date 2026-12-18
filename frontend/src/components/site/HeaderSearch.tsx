"use client";

import { SearchIcon, XIcon } from "lucide-react";
import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { getPathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Header search (T3.6): an icon that expands into a box over the header row, so the nav does
// not move. A GET form (next/form, a client-side navigation) to /search?q=, which searches
// courses, events, trainers and pages.
export function HeaderSearch({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  return (
    <div className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        aria-label={t("searchLabel")}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(true)}
        className="grid size-10 place-items-center rounded-full hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <SearchIcon aria-hidden="true" className="size-5" />
      </button>
      {open && (
        <Form
          id={id}
          action={getPathname({ locale, href: "/search" })}
          role="search"
          // next/form navigates on the client, so the header stays mounted: close the box.
          onSubmit={() => close(false)}
          onKeyDown={(e) => e.key === "Escape" && close(true)}
          onBlur={(e) => {
            // Close when focus leaves the form, unless something was typed.
            const input = e.currentTarget.elements.namedItem("q") as HTMLInputElement;
            if (!e.currentTarget.contains(e.relatedTarget) && !input.value) close(false);
          }}
          className="absolute top-1/2 right-0 z-10 w-[min(20rem,calc(100vw-6rem))] -translate-y-1/2"
        >
          <label htmlFor={`${id}-q`} className="sr-only">
            {t("searchLabel")}
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground"
          />
          <input
            id={`${id}-q`}
            type="search"
            name="q"
            autoFocus
            placeholder={t("searchPlaceholder")}
            className="h-11 w-full rounded-full border border-[#DDD8D0] bg-card pr-11 pl-11 text-sm shadow-[0_12px_32px_-12px_rgb(37_36_34/0.25)] outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="button"
            aria-label={t("searchClose")}
            onClick={() => close(true)}
            className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </button>
          <button type="submit" className="sr-only">
            {t("searchButton")}
          </button>
        </Form>
      )}
    </div>
  );
}
