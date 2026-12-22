import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("Dashboard search always shows the latest search, and paging stays in the URL", async ({
  page,
}) => {
  await login(page, "admin@example.com", { next: "/admin" });
  const sidebar = page.getByRole("navigation", { name: "Admin sections" });
  const box = page.getByRole("searchbox", { name: "Search table" });

  for (const reference of ["ENR-2026-000012", "ENR-2026-000008"]) {
    await sidebar.getByRole("link", { name: "Dashboard" }).click();
    const search = page.getByRole("searchbox", { name: /Search name/ });
    await search.fill(reference);
    await search.press("Enter");
    await expect(page).toHaveURL(new RegExp(`q=${reference}`));
    await expect(box).toHaveValue(reference);
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText(reference);
  }

  // The sidebar link clears the search too.
  await sidebar.getByRole("link", { name: "Registrations" }).click();
  await expect(box).toHaveValue("");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.reload();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  await box.pressSequentially("ENR-2026", { delay: 15 });
  await expect(box).toHaveValue("ENR-2026");
  await expect(page).toHaveURL(/registrations\?q=ENR-2026$/);
});

test("Confirming never moves the panel on to the next person", async ({ page, request }) => {
  const snapshot = await (await request.get("/dev/mock-registrations")).json();
  try {
    await login(page, "admin@example.com", { next: "/admin/registrations?status=pending" });
    const rows = page.locator("tbody tr");
    const confirm = page.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeVisible();
    const before = await rows.count();
    await confirm.click();
    await expect(page.getByRole("status").filter({ hasText: "is now confirmed" })).toBeFocused();
    await expect(rows).toHaveCount(before - 1);
    await expect(confirm).toHaveCount(0);
  } finally {
    await request.put("/dev/mock-registrations", { data: snapshot });
  }
});

test("An abandoned new form opens empty next time", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/trainers" });
  const add = page.getByRole("link", { name: "Add trainer", exact: true });
  await add.click();
  await page.locator("#trainer-name").fill("Half typed");
  await page.getByRole("link", { name: "Cancel" }).click();
  await add.click();
  await expect(page.locator("#trainer-name")).toHaveValue("");
});
