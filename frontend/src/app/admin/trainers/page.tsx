import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { TrainersScreen } from "@/features/admin/trainers/TrainersScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.trainers") };
}

export default async function Page({ searchParams }: PageProps<"/admin/trainers">) {
  const { deleted, name } = await searchParams;
  return (
    <TrainersScreen
      deleted={
        typeof deleted === "string" && typeof name === "string" ? { id: deleted, name } : undefined
      }
    />
  );
}
