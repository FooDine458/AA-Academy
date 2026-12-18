// T4.4: pages that need a signed-in user. The proxy redirects to login without a session cookie;
// the API still decides access (a student can reach /admin here, and admin pages check the role).
export const SESSION_COOKIES = ["aa_access", "aa_refresh"] as const;
/** Readable flag the proxy sets beside the httpOnly cookies. Holds no token: it only lets guests skip /auth/me. */
export const SESSION_HINT = "aa_session";

export function isProtectedPath(pathname: string) {
  return /^\/(?:(?:en|km)\/)?account(?:\/|$)|^\/admin(?:\/|$)/.test(pathname);
}

/** Login page for a protected path; the admin portal is English only. */
export function loginUrl(pathname: string, search = "") {
  const locale = /^\/km(?:\/|$)/.test(pathname) ? "km" : "en";
  return `/${locale}/login?next=${encodeURIComponent(pathname + search)}`;
}
