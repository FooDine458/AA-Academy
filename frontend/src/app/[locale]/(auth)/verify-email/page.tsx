import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { VerifyEmail } from "@/features/auth/components/AuthForms";
import { AuthShell, FormFallback } from "@/features/auth/components/AuthShell";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.verify");
  return pageMetadata(t("metaTitle"));
}

export default function Page() {
  return (
    <AuthShell>
      <Suspense fallback={<FormFallback />}>
        <VerifyEmail />
      </Suspense>
    </AuthShell>
  );
}
