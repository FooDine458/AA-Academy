import { MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/lib/site-config";

import { Logo } from "./Logo";
import { FacebookIcon, LinkedinIcon } from "./SocialIcons";

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

const socialClass =
  "inline-flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/60 hover:text-white focus-visible:ring-3 focus-visible:ring-white/40 focus-visible:outline-none";

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  const year = await getCopyrightYear();
  const { phone, email } = siteConfig.contact;

  return (
    <footer className="bg-footer text-white/75">
      <div className="container-site grid gap-10 py-14 md:grid-cols-2 lg:flex lg:justify-between lg:gap-16">
        <div className="flex flex-col items-start gap-6">
          <Logo size="lg" />
          <Button asChild variant="inverse">
            <Link href="/contact">{t("contactUs")}</Link>
          </Button>
        </div>

        <address className="not-italic lg:max-w-sm">
          <p className="flex gap-3 leading-relaxed">
            <MapPinIcon className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {t("address")}
          </p>
          <div className="my-5 border-t border-white/10" />
          <p className="font-bold text-white uppercase">{t("academyName")}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a
                href={`tel:${phone.replaceAll("-", "")}`}
                className="inline-flex items-center gap-3 hover:text-white"
              >
                <PhoneIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("phone")}: </span>
                {phone}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-3 hover:text-white"
              >
                <MailIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">{t("email")}: </span>
                {email}
              </a>
            </li>
          </ul>
        </address>

        <div className="lg:flex lg:flex-col lg:items-end">
          <p className="eyebrow text-white">{t("followUs")}</p>
          <ul className="mt-4 flex gap-3">
            <li>
              <a
                href={siteConfig.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("facebook")}
                className={socialClass}
              >
                <FacebookIcon className="size-4" />
              </a>
            </li>
            <li>
              <a
                href={siteConfig.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("linkedin")}
                className={socialClass}
              >
                <LinkedinIcon className="size-4" />
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <p className="container-site py-7 text-center text-sm text-white/60">
          {t("copyright", { year, name: siteConfig.brand.name })}
        </p>
      </div>
    </footer>
  );
}
