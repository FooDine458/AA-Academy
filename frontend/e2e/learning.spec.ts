import { expect, test } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// Phase 3, on mocks (D58). Skipped unless NEXT_PUBLIC_FEATURE_LMS is on.
test("a student sees their online courses and filters them", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await expect(title).toHaveText("Pick up where you left off");
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  const courses = page.getByRole("region", { name: "Your courses" });
  await expect(courses.getByRole("article")).toHaveCount(3);

  await courses.getByRole("button", { name: "Completed" }).press("Enter");
  await expect(courses.getByRole("article")).toHaveCount(1);
  await expect(page).toHaveURL(/\?show=completed$/);
  await page.reload();
  await expect(courses.getByRole("article")).toHaveCount(1);
});

test("a student searches the library and keeps the filters after a reload", async ({ page }) => {
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn/library" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  const cards = page.getByRole("main").getByRole("article");
  await expect(cards).toHaveCount(6);
  await expect(page.getByRole("link", { name: "See the learning pass" })).toBeVisible();
  await page.getByRole("button", { name: "Open to me" }).press("Enter");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "All courses" }).click();
  await page.getByRole("searchbox", { name: "Search courses" }).pressSequentially("lim sopheap");
  await expect(cards).toHaveCount(1);
  await expect(page).toHaveURL(/\?q=lim\+sopheap$/);
  await page.reload();
  await expect(cards).toHaveCount(1);
  await page.getByRole("navigation", { name: "Learning" }).getByText("Library").click();
  await expect(cards).toHaveCount(6);
  const box = page.getByRole("searchbox", { name: "Search courses" });
  await expect(box).toHaveValue("");
  await box.pressSequentially("lim sopheap");
  await page.getByRole("button", { name: "TAX" }).click();
  await page.getByRole("button", { name: "Show all courses" }).press("Enter");
  await expect(box).toBeFocused();
  await expect(cards).toHaveCount(6);
  await expect(page).toHaveURL(/\/learn\/library$/);
});

test("a student opens a course from the library and reads what is inside", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn/library?category=TAX" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.getByRole("link", { name: "View course" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Tax Compliance Fundamentals for SMEs",
  );
  await expect(page.getByRole("link", { name: "Buy this course" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Watch free/ })).toHaveCount(1);
  await page.getByRole("button", { name: /^Records that hold up/ }).press("Enter");
  await expect(page.getByText("Setting up a simple folder system")).toBeVisible();
  await expect(page.getByText("Your monthly filing calendar")).toHaveCount(0);

  await page.goto("/en/learn/courses/NONE");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Course not found");
});

test("a student compares the learning pass, and a pass holder is not asked to buy it", async ({
  page,
}) => {
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn/pass" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await expect(title).toHaveText(/^Four courses open\./);
  const get = page.getByRole("link", { name: "Get the pass" });
  await expect(get).toHaveAttribute("href", "/en/learn/pass/checkout");
  await expect(page.getByText("Practical AI for Everyday Work (yours) and Tax")).toBeVisible();
  await expect(page.getByRole("row", { name: /^You pay/ })).toContainText("Once, from $15");

  await page.context().clearCookies();
  await login(page, "gracepass@example.com", { next: "/en/learn" });
  await page.getByRole("link", { name: "See what your pass covers" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Your learning pass" })).toBeVisible();
  await expect(
    page.getByText("Payment is due. Access ends 27 Dec 2026.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Renew the pass" })).toBeVisible();
  await expect(page.getByRole("row", { name: /^You pay/ })).toContainText("$10 every month");
  await expect(get).toHaveCount(0);
});

test("a student resumes a lesson, watches some of it and finds the place again", async ({
  page,
}) => {
  const restore = keepMockData(page);
  // No other test writes the progress of this student.
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  try {
    await page.getByRole("link", { name: "Resume lesson" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Building the slides");
    const position = page.getByRole("slider", { name: "Position in the lesson" });
    await expect(position).toHaveAttribute("aria-valuetext", "6:48 of 15:20");

    const video = page.getByRole("region", { name: "Video" });
    await video.getByRole("button", { name: "Play" }).first().press("Enter");
    // The big button is gone, and the focus stays in the player.
    await expect(video.getByRole("button", { name: "Pause" })).toBeFocused();
    await expect(position).toHaveAttribute("aria-valuetext", /^6:5\d of/);
    const saved = page.waitForResponse((r) => r.url().endsWith("/progress") && r.ok());
    await video.getByRole("button", { name: "Pause" }).press("Enter");
    await saved;
    await position.press("ArrowRight");
    const stopped = await position.getAttribute("aria-valuetext");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Lesson transcript/ }).press("Enter");
    expect((await download).suggestedFilename()).toBe("transcript.pdf");

    // Leaving saves the move that was made after the pause.
    const left = page.waitForResponse((r) => r.url().endsWith("/progress") && r.ok());
    const lessons = page.getByRole("navigation", { name: "Course lessons" });
    await lessons.getByRole("link", { name: /^Reviewing before you send/ }).press("Enter");
    await left;
    const title = page.getByRole("heading", { level: 1, name: "Reviewing before you send" });
    await expect(title).toBeFocused();
    await expect(page).toHaveTitle(/^Reviewing before you send/);
    await page.goto("/en/learn/courses/AI2601-201/lessons/building-the-slides");
    await expect(position).toHaveAttribute("aria-valuetext", stopped!);
  } finally {
    await restore();
  }
});

test("a lesson and the page after it have side margins", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn/courses/LAW2601-201" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.getByRole("link", { name: "Start", exact: true }).click();
  await expect(title).toHaveText("What makes a contract");
  const lessons = page.getByRole("navigation", { name: "Course lessons" });
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
  const right = await lessons.evaluate((el) => innerWidth - el.getBoundingClientRect().right);
  expect(right).toBeGreaterThanOrEqual(20);
  // Next.js keeps the lesson hidden in the page.
  await page.goBack();
  await expect(title).toHaveText("Contract Basics for SMEs");
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
  await page.getByRole("link", { name: "All video courses" }).click();
  await expect(title).toHaveText("Video courses");
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
});

test("a lesson stays closed without access, except the free one", async ({ page }) => {
  await login(page, "empty@example.com", { next: "/en/learn" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.goto("/en/learn/courses/AI2601-201/lessons/building-the-slides");
  await expect(title).toHaveText("This lesson is locked");
  await expect(page.getByRole("link", { name: "Buy this course" })).toBeVisible();
  await page.goto("/en/learn/courses/AI2601-201");
  await page.getByRole("link", { name: /^Watch free/ }).press("Enter");
  await expect(title).toHaveText("What AI can and can't do");
  await expect(page.getByText("Your progress is not saved.")).toBeVisible();
});

test("the public catalog mixes in the video courses", async ({ page }) => {
  await page.goto("/en/courses");
  const video = page.getByRole("radio", { name: "Video course" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Live webinar" })).toBeVisible();
  test.skip((await video.count()) === 0, "LMS is off");

  await video.check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/[?&]format=online_video/);
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(6);
  await page.getByRole("link", { name: /^View course.*TAX2601-101$/ }).click();
  // A visitor signs in first, then lands on the course.
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Flearn%2Fcourses%2FTAX2601-101$/);
});

test("the learning pages ask for a login first", async ({ page }) => {
  await page.goto("/en/learn");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Flearn$/);
});
