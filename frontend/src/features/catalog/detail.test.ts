import { describe, expect, it } from "vitest";

import { batchesOf, getCourse, otherWebinars } from "./detail";

describe("course detail helpers", () => {
  it("groups batches of the same course by category, level-part and title, soonest first", () => {
    const course = getCourse("AI2604-101")!;
    expect(batchesOf(course).map((c) => c.code)).toEqual(["AI2603-101", "AI2604-101"]);
  });

  it("does not group a different course in the same category", () => {
    expect(batchesOf(getCourse("AI2701-201")!).map((c) => c.code)).toEqual(["AI2701-201"]);
  });

  it("lists other webinars only, without the current one", () => {
    const course = getCourse("LAW2703-101")!;
    const more = otherWebinars(course);
    expect(more).toHaveLength(3);
    expect(more.every((c) => c.mode === "online_live" && c.code !== course.code)).toBe(true);
  });

  it("returns undefined for an unknown code", () => {
    expect(getCourse("XX0000-000")).toBeUndefined();
  });
});
