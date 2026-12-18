import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InquiryDetail } from "@/features/admin/inquiries/InquiryDetail";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.inquiries") };
}

export default async function Page({ params }: PageProps<"/admin/inquiries/[id]">) {
  const { id } = await params;
  return <InquiryDetail id={decodeURIComponent(id)} />;
}
