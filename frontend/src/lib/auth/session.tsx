"use client";

import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { Toast } from "@/components/ui/toast";
import { ApiError, getMe, logout as logoutRequest, type SessionUser } from "@/lib/api/client";

type Session =
  | { status: "loading"; user: null }
  | { status: "signed-in"; user: SessionUser }
  | { status: "signed-out"; user: null }
  | { status: "error"; user: null }; // the API failed, so we do not know

const SessionContext = createContext<(Session & { logout: () => Promise<void> }) | null>(null);

// T4.4: who is signed in, from GET /api/auth/me. Tokens stay in httpOnly cookies; this only
// holds the user the API returns. Login and logout reload the page, so one fetch per load is enough.
export function SessionProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const t = useTranslations("Nav");
  const [logoutFailed, setLogoutFailed] = useState(false);
  const [session, setSession] = useState<Session>({ status: "loading", user: null });

  useEffect(() => {
    getMe().then(
      ({ user }) => setSession({ status: "signed-in", user }),
      (e: unknown) =>
        setSession({
          status: e instanceof ApiError && e.status === 401 ? "signed-out" : "error",
          user: null,
        }),
    );
  }, []);

  async function logout() {
    // A page with unsaved work may ask first and stop the logout (trainer portal).
    if (!window.dispatchEvent(new Event("admin:logout", { cancelable: true }))) return;
    setLogoutFailed(false);
    try {
      await logoutRequest();
    } catch (e) {
      // Only the server can clear the cookies. On a 401 the session is over already; after any other
      // failure it still works, so say so instead of showing a page that looks signed out.
      if (!(e instanceof ApiError && e.status === 401)) {
        window.dispatchEvent(new Event("admin:logout-failed"));
        setLogoutFailed(true);
        return;
      }
    }
    // Full load on purpose: every component and server page starts again signed out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`);
  }

  return (
    <SessionContext value={{ ...session, logout }}>
      {children}
      {logoutFailed ? (
        <div className="fixed inset-x-4 bottom-4 z-50 rounded-2xl bg-card sm:left-auto">
          <Toast
            tone="error"
            title={t("logoutFailedTitle")}
            description={t("logoutFailedText")}
            onDismiss={() => setLogoutFailed(false)}
            dismissLabel={t("dismiss")}
          />
        </div>
      ) : null}
    </SessionContext>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs <SessionProvider>");
  return session;
}
