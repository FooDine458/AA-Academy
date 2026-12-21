import { expect, type Page } from "@playwright/test";

/** Signs in through the real login page. The mock API accepts password123 for any account. */
export async function login(
  page: Page,
  email: string,
  options: { next?: string; password?: string } = {},
) {
  const { next, password = "password123" } = options;
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  await page.goto(`/en/login${query}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 15_000 });
  await expect(page).not.toHaveURL(/\/login/);
}
