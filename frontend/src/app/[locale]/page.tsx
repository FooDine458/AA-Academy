import { useTranslations } from "next-intl";

import { LocaleSwitcher } from "@/components/site/LocaleSwitcher";

// Placeholder until T2.4 builds the Home page from the prototype.
export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <main className="container-site flex flex-1 flex-col justify-center gap-6 py-24">
      <p className="eyebrow border-l border-foreground/30 pl-3">{t("eyebrow")}</p>
      <h1 className="text-display">{t("title")}</h1>
      <p className="text-lead text-muted-foreground">{t("comingSoon")}</p>
      <LocaleSwitcher />
    </main>
  );
}
