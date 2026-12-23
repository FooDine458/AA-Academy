import { expect, test } from "@playwright/test";

// P2.4-06. Needs the promotions and payments flags.
test("a guest registers a group of 2 for approval", async ({ page }) => {
  await page.goto("/en/enroll/group?course=AI2701-201");
  test.skip(
    (await page.getByRole("heading", { level: 1, name: "Register a group" }).count()) === 0,
    "the promotions or payments flag is off",
  );

  await expect(page.locator("#group-courseCode")).toHaveValue("AI2701-201");
  for (const [prefix, name, email] of [
    ["organizer", "E2E Organizer", "organizer.e2e@example.com"],
    ["attendees-0", "E2E Attendee One", "one.group.e2e@example.com"],
    ["attendees-1", "E2E Attendee Two", "two.group.e2e@example.com"],
  ]) {
    await page.locator(`#group-${prefix}-name`).fill(name);
    await page.locator(`#group-${prefix}-email`).fill(email);
    await page.locator(`#group-${prefix}-phone`).fill("012-000-780");
  }
  await page.getByRole("button", { name: "Send for approval" }).click();

  await expect(
    page.getByRole("heading", { name: "We are checking your group registration" }),
  ).toBeFocused({ timeout: 15_000 });
  await expect(page.getByText(/^GRP-\d{4}-\d{6}$/)).toBeVisible();
});
