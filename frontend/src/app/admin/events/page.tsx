import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EventsScreen } from "@/features/admin/events/EventsScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.events") };
}

export default async function Page({ searchParams }: PageProps<"/admin/events">) {
  const { deleted, name } = await searchParams;
  return (
    <EventsScreen
      deleted={
        typeof deleted === "string" && typeof name === "string" ? { id: deleted, name } : undefined
      }
    />
  );
}
