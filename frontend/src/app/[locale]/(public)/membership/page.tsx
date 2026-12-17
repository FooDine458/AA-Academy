import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { NextStep } from "@/components/site/NextStep";
import {
  INQUIRY_HREF,
  ManageSection,
  MembershipHero,
  PricingSection,
  StepsSection,
} from "@/features/membership/components/MembershipSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Membership");
  return pageMetadata(t("metaTitle"), t("hero.lead"));
}

// Sections follow the prototype's Membership screen (not in the PDF); PLAN T2.9 limits it
// to benefits and terms, so the price says "coming soon" and there is no purchase.
export default function MembershipPage() {
  const t = useTranslations("Membership");
  const tNext = useTranslations("NextStep");

  return (
    <>
      <MembershipHero />
      <StepsSection />
      <PricingSection />
      <ManageSection />
      <NextStep
        eyebrow={tNext("eyebrow")}
        title={tNext("title")}
        text={t("next.text")}
        links={[
          { eyebrow: tNext("explore"), title: tNext("exploreTraining"), href: "/courses" },
          { eyebrow: tNext("letsTalk"), title: t("next.ask"), href: INQUIRY_HREF },
        ]}
      />
    </>
  );
}
