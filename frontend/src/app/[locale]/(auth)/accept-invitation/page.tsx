import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AcceptInvitationForm } from "@/features/auth/components/AcceptInvitationForm";
import { AuthShell, FormFallback } from "@/features/auth/components/AuthShell";
import { features } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.acceptInvitation");
  return { ...(await pageMetadata(t("metaTitle"))), robots: { index: false } };
}

// P2.1-08: the link in a trainer invitation email.
export default function Page() {
  if (!features.trainerPortal) notFound();
  return (
    <AuthShell>
      <Suspense fallback={<FormFallback />}>
        <AcceptInvitationForm />
      </Suspense>
    </AuthShell>
  );
}
