import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { chipClass, memberPriced } from "../data";

export function MemberPrices() {
  const t = useTranslations("MemberHome.prices");

  return (
    <section className="container-site pt-20 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="mt-3 max-w-[20ch] text-title">{t("title")}</h2>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 border-b-2 border-brand pb-1.5 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t("seeAll")}
          <ArrowUpRightIcon className="size-3" aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {memberPriced.map((c) => (
          <li key={c.code}>
            <Link
              href={`/courses/${c.code}`}
              className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className={cn("flex h-28 flex-col items-start p-4", chipClass[c.category])}>
                <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold">
                  {c.code}
                </span>
                <span className="mt-auto text-sm font-semibold">{c.date}</span>
              </span>
              <span className="flex flex-1 flex-col gap-2.5 p-5">
                <span className="text-lg font-bold">{c.title}</span>
                <span className="text-sm text-muted-foreground">
                  {t("inPerson")} · {c.trainer}
                </span>
                <span className="mt-auto flex flex-wrap items-baseline gap-2 border-t border-border pt-3.5">
                  <span className="text-2xl font-extrabold text-brand-deep">{c.member}</span>
                  <s className="text-sm text-muted-foreground">
                    <span className="sr-only">{t("fullPrice")} </span>
                    {c.full}
                  </s>
                  <span className="ml-auto rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand-deep">
                    {t("memberPrice")}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
