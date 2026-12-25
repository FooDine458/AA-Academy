import { afterEach, describe, expect, it, vi } from "vitest";

import { isProtectedPath, loginUrl } from "@/lib/auth/routes";

import { ApiError, apiFetch, getFeaturedCourses } from "./client";

const json = (status: number, body: unknown = null) =>
  new Response(JSON.stringify(body), { status });

function mockFetch(responses: Record<string, number[]>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const status = responses[url].shift()!;
      return json(status, status === 200 ? { ok: true } : null);
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("apiFetch session refresh", () => {
  it("refreshes once on 401 and retries the request", async () => {
    const calls = mockFetch({ "/api/me/profile": [401, 200], "/api/auth/refresh": [200] });
    await expect(apiFetch("/me/profile")).resolves.toEqual({ ok: true });
    expect(calls).toEqual(["/api/me/profile", "/api/auth/refresh", "/api/me/profile"]);
  });

  it("gives up after a failed refresh", async () => {
    const calls = mockFetch({ "/api/me/profile": [401], "/api/auth/refresh": [401] });
    await expect(apiFetch("/me/profile")).rejects.toEqual(new ApiError(401, null));
    expect(calls).toEqual(["/api/me/profile", "/api/auth/refresh"]);
  });

  it("reports an outage during refresh instead of a signed-out session", async () => {
    mockFetch({ "/api/me/profile": [401], "/api/auth/refresh": [502] });
    await expect(apiFetch("/me/profile")).rejects.toEqual(new ApiError(502, null));
  });

  it("shares one refresh between parallel 401s", async () => {
    const calls = mockFetch({
      "/api/a": [401, 200],
      "/api/b": [401, 200],
      "/api/auth/refresh": [200],
    });
    await Promise.all([apiFetch("/a"), apiFetch("/b")]);
    expect(calls.filter((c) => c === "/api/auth/refresh")).toHaveLength(1);
  });

  it("refreshes before logging out, so an expired session still ends", async () => {
    const calls = mockFetch({ "/api/auth/logout": [401, 200], "/api/auth/refresh": [200] });
    await apiFetch("/auth/logout", { method: "POST" });
    expect(calls).toEqual(["/api/auth/logout", "/api/auth/refresh", "/api/auth/logout"]);
  });

  it("does not refresh for a wrong login", async () => {
    const calls = mockFetch({ "/api/auth/login": [401] });
    await expect(apiFetch("/auth/login")).rejects.toBeInstanceOf(ApiError);
    expect(calls).toEqual(["/api/auth/login"]);
  });
});

describe("typed client", () => {
  it("loads the featured course from GET /api/courses?featured=true", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        return json(200, {
          courses: [{ code: "AI2602-101", title: "Double Your Productivity With AI" }],
        });
      }),
    );
    const { courses } = await getFeaturedCourses();
    expect(calls).toEqual(["/api/courses?featured=true"]);
    expect(courses[0]).toEqual({
      code: "AI2602-101",
      title: "Double Your Productivity With AI",
    });
  });
});

describe("protected paths", () => {
  it("covers account pages in both locales and the admin portal", () => {
    for (const p of [
      "/account",
      "/en/account",
      "/km/account/enrollments",
      "/learn",
      "/km/learn/library",
      "/admin",
      "/admin/courses",
    ]) {
      expect(isProtectedPath(p)).toBe(true);
    }
    for (const p of ["/en", "/en/accounting", "/en/learning", "/km/login", "/administrator"]) {
      expect(isProtectedPath(p)).toBe(false);
    }
  });

  it("sends people back to the page they asked for, in their language", () => {
    expect(loginUrl("/km/account", "?tab=1")).toBe("/km/login?next=%2Fkm%2Faccount%3Ftab%3D1");
    expect(loginUrl("/admin")).toBe("/en/login?next=%2Fadmin");
  });
});
