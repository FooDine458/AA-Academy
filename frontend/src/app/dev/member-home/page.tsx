import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/site/SiteFooter";
import { CoreCoursesSection } from "@/features/home/components/CoreCoursesSection";
import { ExpertiseSection } from "@/features/home/components/ExpertiseSection";
import { FaqSection } from "@/features/home/components/FaqSection";
import { IntroSection } from "@/features/home/components/IntroSection";
import { NextStepSection } from "@/features/home/components/NextStepSection";
import { VoicesSection } from "@/features/home/components/VoicesSection";
import { MemberHeader } from "@/features/member-home/components/MemberHeader";
import { MemberHero } from "@/features/member-home/components/MemberHero";
import { MemberPrices } from "@/features/member-home/components/MemberPrices";
import { MyEnrollments } from "@/features/member-home/components/MyEnrollments";
import messages from "@/messages/en.json";

// Design reference for the Phase 2 member Home (T2.9b). Fake data, no auth, hidden in production.
export const metadata: Metadata = { title: "Member home (prototype)", robots: { index: false } };

export default function MemberHomePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Asia/Phnom_Penh">
      <MemberHeader />
      <main id="main-content" className="flex flex-1 flex-col">
        <MemberHero />
        <MyEnrollments />
        <CoreCoursesSection />
        <MemberPrices />
        <IntroSection />
        <ExpertiseSection />
        <VoicesSection />
        <FaqSection />
        <NextStepSection />
      </main>
      <SiteFooter />
    </NextIntlClientProvider>
  );
}
