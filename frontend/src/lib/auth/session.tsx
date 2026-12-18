"use client";

import { useLocale } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getMe, logout as logoutRequest, type SessionUser } from "@/lib/api/client";
import { SESSION_HINT } from "@/lib/auth/routes";

type Session =
  | { status: "loading"; user: null }
  | { status: "signed-in"; user: SessionUser }
  | { status: "signed-out"; user: null };

const SessionContext = createContext<(Session & { logout: () => Promise<void> }) | null>(null);

// T4.4: who is signed in, from GET /api/auth/me. Tokens stay in httpOnly cookies; this only
// holds the user the API returns. Login and logout reload the page, so one fetch per load is enough.
export function SessionProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [session, setSession] = useState<Session>({ status: "loading", user: null });

  useEffect(() => {
    // No flag from the proxy means a guest: skip /auth/me and the refresh call its 401 triggers.
    const hinted = document.cookie.split("; ").includes(`${SESSION_HINT}=1`);
    (hinted ? getMe() : Promise.reject(new Error("guest"))).then(
      ({ user }) => setSession({ status: "signed-in", user }),
      () => setSession({ status: "signed-out", user: null }),
    );
  }, []);

  async function logout() {
    // Leave even if the call fails: the server clears the cookies when it can.
    await logoutRequest().catch(() => undefined);
    // Full load on purpose: every component and server page starts again signed out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`);
  }

  return <SessionContext value={{ ...session, logout }}>{children}</SessionContext>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs <SessionProvider>");
  return session;
}
