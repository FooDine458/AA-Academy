import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// P2.5-07 and P2.5-13. Needs the certificates flag.
test("Admin issues several certificates at once, revokes one and filters the list", async ({
  page,
}) => {
  const restore = keepMockData(page);
  await login(page, "admin@example.com", { next: "/admin/certificates" });
  const heading = page.getByRole("heading", { level: 1, name: "Certificates" });
  await expect(heading.or(page.getByText("This page could not be found"))).toBeVisible();
  test.skip((await heading.count()) === 0, "the certificates flag is off");

  try {
    const all = page.getByRole("button", { name: /^Issue all \d+$/ });
    await expect(all).toBeVisible({ timeout: 15_000 });
    const count = Number((await all.innerText()).match(/\d+/)![0]);
    await all.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("listitem")).toHaveCount(count);
    await dialog.getByRole("button", { name: `Issue ${count} certificates` }).click();
    const issued = page.getByRole("status").filter({ hasText: `Issued ${count} certificates` });
    await expect(issued).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("No one is waiting for a certificate.")).toBeVisible();
    const number = (await issued.innerText()).match(/CERT-\d{4}-\d{5}/)![0];

    await page.getByRole("button", { name: `Revoke ${number}` }).click();
    await dialog.getByRole("textbox").fill("E2E: issued by mistake");
    await dialog.getByRole("button", { name: /^Revoke/ }).click();
    await expect(dialog).toHaveCount(0, { timeout: 15_000 });

    // The same person can be approved again, and the dialog says what happened before.
    await page.getByRole("button", { name: /^Issue certificate to/ }).click();
    await expect(
      dialog.getByText("An earlier certificate for this course was revoked."),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    const filters = page.getByRole("group", { name: "Filter certificates" });
    await filters.getByRole("button", { name: /^Revoked/ }).click();
    await expect(page).toHaveURL(/[?&]status=revoked/);
    await expect(page.getByRole("table").getByText(number)).toBeVisible();
    await expect(page.getByRole("table").getByText("Valid", { exact: true })).toHaveCount(0);
    await filters.getByRole("button", { name: /^Valid/ }).click();
    await expect(page.getByRole("table").getByText(number)).toHaveCount(0);
  } finally {
    await restore();
  }
});

// P2.5-15. Needs the system flag.
test("Admin filters the audit log, and the export follows the filters", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/settings?tab=audit" });
  const log = page.getByRole("group", { name: "Filter the audit log" });
  const missing = page.getByText("This page could not be found");
  await expect(log.or(missing)).toBeVisible({ timeout: 15_000 });
  test.skip((await missing.count()) > 0, "the system flag is off");

  await log
    .getByRole("combobox", { name: "User", exact: true })
    .selectOption({ label: "CHEA Sophea" });
  await log.getByRole("combobox", { name: "Type", exact: true }).selectOption("payment");
  await log.getByLabel("From").fill("2026-12-01");
  await log.getByLabel("To").fill("2026-12-20");
  await expect(page).toHaveURL(/actorId=usr-2026-00005/);
  const table = page.getByRole("table");
  await expect(page.getByRole("region", { name: "Audit log" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(table.getByText("CHEA Sophea").first()).toBeVisible();
  await expect(table.getByText("SOK Malis")).toHaveCount(0);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const csv = await readFile((await (await download).path())!, "utf8");
  expect(csv).toContain("CHEA Sophea");
  expect(csv).not.toContain("SOK Malis");

  await log.getByLabel("To").fill("2026-12-01");
  await expect(page.getByText("No entries match these filters.")).toBeVisible();
  await log.getByRole("button", { name: "Clear filters" }).click();
  await expect(table.getByText("SOK Malis").first()).toBeVisible();

  // An account that is gone still shows as the filter.
  await page.goto("/admin/settings?tab=audit&actorId=usr-gone");
  await expect(log.getByRole("combobox", { name: "User", exact: true })).toHaveValue("usr-gone");
});
