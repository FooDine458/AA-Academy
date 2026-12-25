import { expect, test } from "@playwright/test";

import { login } from "./helpers";

// A member has a different account button, menu and a membership card; a normal account does not.
test("a normal account keeps the plain look and is invited to join", async ({ page }) => {
  // Not student@example.com: that one may have joined on a dev server that is in use.
  await login(page, "never.joined@example.com", { next: "/en/account" });
  const chip = page.getByRole("banner").getByRole("button", { name: /SOK Malis/ });
  await expect(chip).toContainText("My account");
  await chip.click();
  const join = page.getByRole("menuitem", { name: "Become a member" });
  await expect(page.getByRole("menuitem", { name: "My enrollments" })).toBeVisible();
  test.skip((await join.count()) === 0, "the membership flag is off");
  await expect(page.getByRole("region", { name: "Your membership card" })).toHaveCount(0);
  await join.click();
  await expect(page).toHaveURL(/\/en\/membership$/);
});

test("a member sees Member on the account button and a membership card", async ({ page }) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  const tab = page.getByRole("navigation", { name: /account/i }).getByText("Membership");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await tab.count()) === 0, "the membership flag is off");
  await expect(page.getByRole("region", { name: "Your membership card" })).toContainText(
    "Member since",
  );
  const chip = page.getByRole("banner").getByRole("button", { name: /Member$/ });
  await chip.press("Enter");
  await page.getByRole("menuitem", { name: "My membership" }).press("Enter");
  await expect(page).toHaveURL(/\/en\/account\/membership$/);
});
