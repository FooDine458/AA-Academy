import { describe, expect, it } from "vitest";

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
