import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";

import { isProtectedPath, loginUrl, SESSION_COOKIES } from "./lib/auth/routes";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // T4.4: no session cookie at all means login first. Only presence is checked here;
  // the API verifies the tokens, and pages refresh or redirect on a 401 (apiFetch).
  if (isProtectedPath(pathname) && !SESSION_COOKIES.some((c) => request.cookies.has(c))) {
    return NextResponse.redirect(new URL(loginUrl(pathname, search), request.url));
  }
  return /^\/admin(?:\/|$)/.test(pathname) ? NextResponse.next() : intl(request);
}

export const config = {
  // Every page except API calls, Next.js internals, files with a dot (favicon.ico) and the
  // developer pages. The admin portal (English only) passes through for the login check alone.
  matcher: "/((?!(?:api|dev)(?:/|$)|_next|_vercel|.*\\..*).*)",
};
