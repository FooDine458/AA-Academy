import { useTranslations } from "next-intl";

import { adminNav, type AdminNavKey } from "../nav";

// T5.1: temporary content for admin sections whose real screens arrive in later tasks.
export function AdminPlaceholder({ section }: { section: AdminNavKey }) {
  const t = useTranslations("Admin");
  const item = adminNav.find((navItem) => navItem.key === section);
  const Icon = item?.Icon;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-brand-deep">{t("brand")}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">
            {t(`nav.${section}`)}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {t(`sections.${section}`)}
          </p>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground">
          {t("comingSoon")}
        </span>
      </div>

      <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
        {Icon ? (
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-brand-deep">
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <p className="max-w-md text-sm text-muted-foreground">{t("comingSoonText")}</p>
      </div>
    </section>
  );
}
