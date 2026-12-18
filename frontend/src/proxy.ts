import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";

import { isProtectedPath, loginUrl, SESSION_COOKIES, SESSION_HINT } from "./lib/auth/routes";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // T4.4: no session cookie at all means login first. Only presence is checked here;
  // the API verifies the tokens, and pages refresh or redirect on a 401 (apiFetch).
  const hasSession = SESSION_COOKIES.some((c) => request.cookies.has(c));
  if (isProtectedPath(pathname) && !hasSession) {
    return NextResponse.redirect(new URL(loginUrl(pathname, search), request.url));
  }
  const response = /^\/admin(?:\/|$)/.test(pathname) ? NextResponse.next() : intl(request);
  // Every sign-in and sign-out ends in a full page load, so the flag is in sync on each page.
  if (hasSession) response.cookies.set(SESSION_HINT, "1", { path: "/", sameSite: "lax" });
  else if (request.cookies.has(SESSION_HINT)) response.cookies.delete(SESSION_HINT);
  return response;
}

export const config = {
  // Every page except API calls, Next.js internals, files with a dot (favicon.ico) and the
  // developer pages. The admin portal (English only) passes through for the login check alone.
  matcher: "/((?!(?:api|dev)(?:/|$)|_next|_vercel|.*\\..*).*)",
};
