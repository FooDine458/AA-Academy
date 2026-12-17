import { describe, expect, it } from "vitest";

import { courses } from "@/features/catalog/data";

import robots from "./robots";
import sitemap from "./sitemap";

describe("sitemap", () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);

  it("lists every course in both languages, with hreflang alternates", () => {
    for (const c of courses) {
      expect(urls).toContain(`http://localhost:3000/en/courses/${c.code}`);
      expect(urls).toContain(`http://localhost:3000/km/courses/${c.code}`);
    }
    const km = entries.find((e) => e.url.endsWith("/km/about"));
    expect(km?.alternates?.languages).toEqual({
      en: "http://localhost:3000/en/about",
      km: "http://localhost:3000/km/about",
    });
  });

  it("leaves out private pages, which robots.txt also blocks", () => {
    expect(urls.some((u) => /\/(dev|admin|account|login|enroll)\b/.test(u))).toBe(false);
    expect(robots().rules).toMatchObject({
      disallow: expect.arrayContaining(["/admin", "/*/account"]),
    });
  });
});
