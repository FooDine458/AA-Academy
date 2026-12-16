import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

export function NextStepSection() {
  const t = useTranslations("Home.nextStep");

  return (
    <section className="container-site pb-20 md:pb-28">
      <div className="grid items-center gap-10 border-t border-border pt-16 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <div>
          <p className="eyebrow flex items-center gap-3 text-brand-deep">
            <span className="h-px w-7 bg-brand-deep" aria-hidden="true" />
            {t("eyebrow")}
          </p>
          <h2 className="mt-4 text-title uppercase">{t("title")}</h2>
          <p className="mt-5 max-w-xl leading-relaxed text-muted-foreground">{t("text")}</p>
        </div>
        <Link
          href="/contact"
          className="group flex items-center justify-between border-y border-border py-6 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span>
            <span className="block text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
              {t("linkEyebrow")}
            </span>
            <span className="mt-1 block text-xl font-semibold">{t("linkTitle")}</span>
          </span>
          <ArrowUpRightIcon
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}
