"use client";

import { CheckCircle2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatCents } from "@/lib/api/phase2";

import type { Course } from "../../catalog/data";
import type { GroupResult } from "../api";

const ROW = "grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4";

// Shown after POST /api/group-registrations: nothing is charged or held yet.
export function GroupConfirmation({
  result,
  email,
  people,
  course,
  onAnother,
}: {
  result: GroupResult;
  email: string;
  people: number;
  course?: Course;
  onAnother: () => void;
}) {
  const t = useTranslations("GroupEnroll.done");
  const tSummary = useTranslations("GroupEnroll.summary");
  const heading = useRef<HTMLHeadingElement>(null);
  const byQuote = result.status === "quote_requested";

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="container-site py-12 md:py-20" aria-labelledby="group-done-heading">
      <div className="mx-auto max-w-[760px] rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.08)] sm:p-9 md:p-10">
        <p className="inline-flex items-center gap-2 rounded-full bg-status-open-soft px-3.5 py-1.5 text-xs font-bold text-status-open">
          <CheckCircle2Icon aria-hidden="true" className="size-4" />
          {t("eyebrow")}
        </p>
        <h2
          id="group-done-heading"
          ref={heading}
          tabIndex={-1}
          className="mt-4 text-title outline-none"
        >
          {t(byQuote ? "quoteTitle" : "title")}
        </h2>
        <p className="mt-3 text-lg leading-relaxed break-words text-muted-foreground">
          {t(byQuote ? "quoteLead" : "lead", { email })}
        </p>

        <dl className="mt-7 overflow-hidden rounded-2xl border border-border bg-cream text-sm">
          <div className="px-5 py-4">
            <dt className="eyebrow text-muted-foreground">{t("reference")}</dt>
            <dd className="mt-1 font-mono text-2xl font-bold break-all">{result.id}</dd>
          </div>
          <div className={ROW}>
            <dt className="text-muted-foreground">{t("people")}</dt>
            <dd className="font-semibold">{people}</dd>
          </div>
          {course && (
            <div className={ROW}>
              <dt className="text-muted-foreground">{t("course")}</dt>
              <dd>
                <span className="block font-semibold">{course.title}</span>
                <span className="mt-0.5 block font-mono text-xs font-bold text-muted-foreground">
                  {course.code}
                </span>
              </dd>
            </div>
          )}
          <div className={ROW}>
            <dt className="text-muted-foreground">{t("total")}</dt>
            <dd className="font-semibold">
              {result.quote ? formatCents(result.quote.totalCents) : tSummary("quote")}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/courses">{t("browse")}</Link>
          </Button>
          <Button size="lg" variant="secondary" onClick={onAnother}>
            {t("another")}
          </Button>
        </div>
      </div>
    </section>
  );
}
