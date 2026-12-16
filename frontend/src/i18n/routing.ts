import { defineRouting } from "next-intl/routing";

// D7: English at launch, Khmer ready. Visitors start on /en; Khmer is chosen with the switcher.
export const routing = defineRouting({
  locales: ["en", "km"],
  defaultLocale: "en",
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
