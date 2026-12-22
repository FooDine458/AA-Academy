import { getResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { StaffRole } from "@/lib/auth/permissions";

const account = (role: StaffRole) => ({
  id: `usr-${role}`,
  name: role,
  email: `${role}@example.com`,
  role,
});
const accounts = (["trainer", "coordinator", "finance", "admin", "super_admin"] as const).map(
  account,
);

let writes: string[];

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FEATURE_SYSTEM", "enabled");
  vi.stubEnv("NEXT_PUBLIC_FEATURE_PAYMENTS", "enabled");
  vi.resetModules();
  writes = [];
  // The dev-only store behind the mock API.
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if (!init?.method) return Response.json({ users: accounts, deletedEmails: [] });
    writes.push(init.method);
    return Response.json({ user: account("coordinator") });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function call(as: StaffRole, method: "POST" | "DELETE", target: StaffRole) {
  const { handlers } = await import("./handlers");
  const url = `http://localhost/api/admin/users${method === "DELETE" ? `/usr-${target}` : ""}`;
  const input = { name: "New", email: "new@example.com", role: target, password: "password123" };
  const response = await getResponse(
    handlers,
    new Request(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        cookie: `aa_access=1; aa_refresh=${encodeURIComponent(`${as}@example.com`)}`,
      },
      body: method === "POST" ? JSON.stringify(input) : undefined,
    }),
    { baseUrl: "http://localhost" },
  );
  return response?.status;
}

it.each([
  ["admin", "POST", "admin"],
  ["admin", "POST", "finance"],
  ["admin", "POST", "super_admin"],
  ["admin", "DELETE", "finance"],
  ["admin", "DELETE", "super_admin"],
  ["coordinator", "POST", "coordinator"],
  ["coordinator", "DELETE", "trainer"],
  ["finance", "DELETE", "coordinator"],
] as const)("%s cannot %s a %s account", async (as, method, target) => {
  expect(await call(as, method, target)).toBe(403);
  expect(writes).toEqual([]);
});

it.each([
  ["admin", "POST", "coordinator", 201],
  ["admin", "DELETE", "trainer", 200],
  ["super_admin", "POST", "admin", 201],
  ["super_admin", "DELETE", "finance", 200],
] as const)("%s can %s a %s account", async (as, method, target, status) => {
  expect(await call(as, method, target)).toBe(status);
  expect(writes).toEqual([method]);
});
