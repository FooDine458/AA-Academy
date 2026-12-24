import { afterEach, describe, expect, it, vi } from "vitest";

import { parseCatalogQuery } from "@/features/catalog/query";

import { currentLink, isActive, isGroup, mainNav, type NavGroup } from "./nav-items";

const training = mainNav.find((e): e is NavGroup => isGroup(e) && e.key === "training")!;

describe("currentLink", () => {
  it("matches path and query exactly", () => {
    expect(currentLink(training.links, "/courses", "duration=short")?.key).toBe("shortCourses");
  });

  it("falls back to the bare path for other queries", () => {
    expect(currentLink(training.links, "/courses", "category=AI")?.key).toBe("allCourses");
    expect(currentLink(training.links, "/courses", "")?.key).toBe("allCourses");
  });

  it("returns nothing on unrelated pages", () => {
    expect(currentLink(training.links, "/about", "")).toBeUndefined();
  });
});

describe("isActive", () => {
  it("matches the prefix and its sub-pages, not look-alike paths", () => {
    expect(isActive("/about", ["/about"])).toBe(true);
    expect(isActive("/about/what-we-do", ["/about"])).toBe(true);
    expect(isActive("/aboutus", ["/about"])).toBe(false);
  });
});

describe("course links", () => {
  it("use filters the catalog understands", () => {
    const plain = JSON.stringify(parseCatalogQuery({}));
    const filtered = training.links.filter((l) => l.href.startsWith("/courses?"));
    expect(filtered).toHaveLength(3);
    for (const { href } of filtered) {
      const params = Object.fromEntries(new URLSearchParams(href.split("?")[1]));
      expect(JSON.stringify(parseCatalogQuery(params)), href).not.toBe(plain);
    }
  });
});

describe("certificate check", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["enabled", true],
    ["", false],
  ])("with the flag %j shows the link: %s", async (flag, shown) => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_CERTIFICATES", flag);
    vi.resetModules();
    const { mainNav: nav } = await import("./nav-items");
    const about = nav.find((e): e is NavGroup => isGroup(e) && e.key === "about")!;
    expect(about.links.some((l) => l.href === "/verify")).toBe(shown);
    expect(isActive("/verify", about.activePrefixes)).toBe(shown);
  });
});
