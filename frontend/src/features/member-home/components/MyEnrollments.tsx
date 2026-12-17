import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { chipClass, enrollments } from "../data";

const statusClass = {
  confirmed: "bg-status-open-soft text-status-open",
  pending: "bg-status-few-soft text-status-few",
} as const;

export function MyEnrollments() {
  const t = useTranslations("MemberHome.enrollments");

  return (
    <section id="my-enrollments" className="bg-cream pb-20">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
            <h2 className="mt-3 text-title">{t("title")}</h2>
          </div>
          <a
            href="#account"
            className="inline-flex items-center gap-2 border-b-2 border-brand pb-1.5 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t("viewAll")}
            <ArrowUpRightIcon className="size-3" aria-hidden="true" />
          </a>
        </div>

        <ul className="mt-8 grid gap-5 md:grid-cols-2">
          {enrollments.map((e) => (
            <li key={e.ref}>
              <article className="flex h-full flex-col gap-3.5 rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-mono text-sm font-bold",
                      chipClass[e.category],
                    )}
                  >
                    {e.code}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-bold",
                      statusClass[e.status],
                    )}
                  >
                    {t(`status.${e.status}`)}
                  </span>
                </div>
                <h3 className="text-xl font-bold">{e.title}</h3>
                <p className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <span>
                    {e.date} · {e.time}
                  </span>
                  <span>
                    {e.venue} · {e.trainer}
                  </span>
                </p>
                <dl className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
                  <div>
                    <dt className="text-[0.65rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">
                      {t("reference")}
                    </dt>
                    <dd className="font-mono text-sm font-bold">{e.ref}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[0.65rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">
                      {t("youPay")}
                    </dt>
                    <dd className="font-bold">{e.paid}</dd>
                  </div>
                </dl>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
