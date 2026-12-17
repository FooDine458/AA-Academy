import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { member, memberFeatured } from "../data";

const stats = ["upcoming", "discount", "completed"] as const;
const statValues = { upcoming: "2", discount: "10%", completed: "1" };

export function MemberHero() {
  const t = useTranslations("MemberHome.hero");

  return (
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site grid items-center gap-14 pt-12 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-14 lg:pb-24">
        <div>
          <p className="eyebrow border-l border-foreground/30 pl-3">{t("eyebrow")}</p>
          <h1 className="mt-6 max-w-[14ch] text-display">
            {t.rich("title", {
              name: member.firstName,
              accent: (chunks) => <span className="text-brand-deep">{chunks}</span>,
            })}
          </h1>
          <p className="mt-8 max-w-xl text-lead text-muted-foreground">{t("lead")}</p>

          <dl className="mt-7 flex max-w-xl flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-border bg-card p-5">
            <div>
              <dt className="sr-only">{t("status.label")}</dt>
              <dd className="inline-flex items-center gap-2 rounded-full bg-status-open-soft px-3.5 py-1.5 text-sm font-bold text-status-open">
                <CheckIcon className="size-3.5" aria-hidden="true" />
                {t("status.active")}
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">{t("status.renews")}</dt>
              <dd className="mt-0.5 font-bold">{member.renews}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">{t("status.memberId")}</dt>
              <dd className="mt-0.5 font-mono text-sm font-bold">{member.id}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">{t("status.plan")}</dt>
              <dd className="mt-0.5 font-bold">{t("status.planValue")}</dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/courses">
                {t("browse")}
                <ArrowUpRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#account">{t("manage")}</a>
            </Button>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-border pt-8">
            {stats.map((key) => (
              <div key={key} className="flex flex-col-reverse gap-3">
                <dt className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {t(`stats.${key}`)}
                </dt>
                <dd className="text-5xl font-extrabold tracking-tight md:text-6xl">
                  {statValues[key]}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative pb-10">
          <div className="relative flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[2rem] rounded-tl-[7rem] bg-linear-to-b from-charcoal-from to-charcoal p-7 text-white sm:min-h-[34rem] sm:p-9 lg:rounded-tl-[9rem]">
            <span className="absolute top-6 right-6 rounded-full bg-charcoal/90 px-3.5 py-1.5 text-[0.65rem] font-semibold tracking-[0.1em] uppercase">
              {t("cardBadge")}
            </span>
            <p className="eyebrow text-white/80">{t("cardEyebrow")}</p>
            <p className="mt-3 mb-10 max-w-sm text-subtitle text-white">{t("cardTitle")}</p>
          </div>

          <Link
            href={`/courses/${memberFeatured.code}`}
            className="group absolute right-4 bottom-0 left-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:right-6 sm:-left-6 sm:p-5"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t("featuredEyebrow", { code: memberFeatured.code })}
              </span>
              <span className="line-clamp-2 block font-bold">{memberFeatured.title}</span>
              <span className="mt-2 flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-extrabold text-brand-deep">
                  {memberFeatured.member}
                </span>
                <s className="text-sm text-muted-foreground">
                  <span className="sr-only">{t("fullPrice")} </span>
                  {memberFeatured.full}
                </s>
                <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-bold text-brand-deep">
                  {t("memberPrice")}
                </span>
              </span>
            </span>
            <ArrowUpRightIcon className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
