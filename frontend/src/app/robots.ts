import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/seo";

const PRIVATE = [
  "account",
  "login",
  "register",
  "verify-email",
  "forgot-password",
  "reset-password",
  "accept-invitation",
  "enroll",
  "checkout",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/dev", ...PRIVATE.map((p) => `/*/${p}`)],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
