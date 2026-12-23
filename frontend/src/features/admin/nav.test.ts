import { describe, expect, it } from "vitest";

import { STAFF_ROLES, type Role } from "@/lib/auth/permissions";
import type { Features } from "@/lib/features";

import { activeNavItem, adminNav, canAccessAdminPath, visibleNavItems } from "./nav";

const flags = (on: boolean): Features => ({
  trainerPortal: on,
  payments: on,
  membership: on,
  promotions: on,
  certificates: on,
  system: on,
});
const off = flags(false);
const on = flags(true);

const keys = (role: Role, features: Features) =>
  visibleNavItems(role, features).map((item) => item.key);

const academy = [
  "dashboard",
  "registrations",
  "courses",
  "students",
  "trainers",
  "events",
  "inquiries",
  "reports",
];

const withBatches = academy.toSpliced(3, 0, "batches");

describe("admin nav", () => {
  it.each([
    ["admin", [...academy, "users"]],
    ["coordinator", academy],
    ["finance", []],
    ["trainer", []],
  ] as const)("shows the Phase 1 menu to %s with every flag off", (role, expected) => {
    expect(keys(role, off)).toEqual(expected);
  });

  it.each([
    [
      "admin",
      [
        ...withBatches,
        "payments",
        "memberships",
        "promotions",
        "certificates",
        "users",
        "settings",
      ],
    ],
    ["coordinator", [...withBatches, "certificates"]],
    ["finance", ["payments"]],
    ["trainer", ["my-batches"]],
  ] as const)("shows %s its sections with every flag on", (role, expected) => {
    expect(keys(role, on)).toEqual(expected);
  });

  it.each<Role>(["student", "visitor" as Role])("gives %s nothing", (role) => {
    expect(keys(role, on)).toEqual([]);
    for (const { href } of adminNav) expect(canAccessAdminPath(role, href, on)).toBe(false);
    expect(canAccessAdminPath(role, "/admin/unknown", on)).toBe(false);
  });

  it("matches the active section for list, detail and unknown paths", () => {
    expect(activeNavItem("/admin")?.key).toBe("dashboard");
    expect(activeNavItem("/admin/courses")?.key).toBe("courses");
    expect(activeNavItem("/admin/courses/42")?.key).toBe("courses");
    expect(activeNavItem("/admin/unknown")).toBeNull();
  });

  it("allows a typed URL only for the sections in the role's menu", () => {
    for (const features of [off, on]) {
      for (const role of STAFF_ROLES) {
        const menu = keys(role, features);
        for (const { key, href } of adminNav) {
          expect(canAccessAdminPath(role, href, features), `${role} ${href}`).toBe(
            menu.includes(key),
          );
        }
      }
    }
  });

  it("blocks a typed URL without the permission or with the flag off", () => {
    expect(canAccessAdminPath("coordinator", "/admin/users", off)).toBe(false);
    expect(canAccessAdminPath("coordinator", "/admin/payments", on)).toBe(false);
    expect(canAccessAdminPath("finance", "/admin/payments/1", off)).toBe(false);
    expect(canAccessAdminPath("finance", "/admin/payments/1", on)).toBe(true);
    expect(canAccessAdminPath("admin", "/admin/settings", on)).toBe(true);
    expect(canAccessAdminPath("admin", "/admin/settings", off)).toBe(false);
  });
});
