import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Localize every page except API calls, Next.js internals, files with a dot (favicon.ico),
  // the English-only admin portal and developer pages.
  matcher: "/((?!(?:api|admin|dev)(?:/|$)|_next|_vercel|.*\\..*).*)",
};
