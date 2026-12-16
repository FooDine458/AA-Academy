import { ArrowUpRightIcon, CalendarDaysIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { featuredCourse, heroStats } from "../data";

export function HeroSection() {
  const t = useTranslations("Home.hero");

  return (
    // Pulls up under the floating header so the cream background starts at the top of the page.
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site grid items-center gap-14 pt-12 pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-14 lg:pb-24">
        <div>
          <p className="eyebrow border-l border-foreground/30 pl-3">{t("eyebrow")}</p>
          <h1 className="mt-6 max-w-[14ch] text-display">
            {t.rich("title", {
              accent: (chunks) => <span className="text-brand-deep">{chunks}</span>,
            })}
          </h1>
          <p className="mt-8 max-w-xl text-lead text-muted-foreground">{t("lead")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/courses">
                {t("exploreCourses")}
                <ArrowUpRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/courses">{t("applyNow")}</Link>
            </Button>
          </div>

          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-border pt-8">
            {heroStats.map((stat) => (
              <div key={stat.key} className="flex flex-col-reverse gap-3">
                <dt className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {t(`stats.${stat.key}`)}
                </dt>
                <dd className="text-5xl font-extrabold tracking-tight md:text-6xl">{stat.value}</dd>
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
            <p className="mt-3 max-w-sm text-subtitle text-white">{t("cardTitle")}</p>
            <Link
              href="/about"
              aria-label={t("cardLink")}
              className="mt-6 mb-10 inline-flex size-11 items-center justify-center rounded-full border border-white/40 transition-colors hover:border-white hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:outline-none"
            >
              <ArrowUpRightIcon className="size-4" />
            </Link>
          </div>

          <Link
            href={`/courses/${featuredCourse.code}`}
            className="group absolute right-4 bottom-0 left-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] transition-shadow hover:shadow-[0_24px_48px_-18px_rgb(37_36_34/0.45)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:right-6 sm:-left-6 sm:p-5"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <CalendarDaysIcon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t("featuredEyebrow")}
              </span>
              <span className="line-clamp-2 block font-bold">{featuredCourse.title}</span>
            </span>
            <ArrowUpRightIcon
              className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
