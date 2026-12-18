import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

import proxy from "./proxy";

// next-intl's middleware does not load under plain Node; the locale routing is not under test here.
vi.mock("next-intl/middleware", () => ({ default: () => () => NextResponse.next() }));

const visit = (path: string, cookie?: string) =>
  proxy(new NextRequest(`http://localhost${path}`, { headers: cookie ? { cookie } : {} }));

describe("proxy session flag", () => {
  it("sets the readable flag when a session cookie exists", () => {
    expect(visit("/en", "aa_refresh=x").cookies.get("aa_session")?.value).toBe("1");
  });

  it("clears a stale flag once the session cookies are gone", () => {
    const res = visit("/en", "aa_session=1");
    expect(res.cookies.get("aa_session")?.value).toBe("");
  });

  it("sends guests on protected pages to login", () => {
    const res = visit("/km/account");
    expect(res.headers.get("location")).toBe("http://localhost/km/login?next=%2Fkm%2Faccount");
  });
});
