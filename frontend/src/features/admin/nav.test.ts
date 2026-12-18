import { describe, expect, it } from "vitest";

import { activeNavItem, canAccessAdminPath, isStaffRole, visibleNavItems } from "./nav";

describe("admin nav", () => {
  it("shows every section to an Admin, including Users", () => {
    const keys = visibleNavItems("admin").map((item) => item.key);
    expect(keys).toEqual([
      "dashboard",
      "registrations",
      "courses",
      "students",
      "trainers",
      "events",
      "inquiries",
      "reports",
      "users",
    ]);
  });

  it("hides Users from a Coordinator", () => {
    const keys = visibleNavItems("coordinator").map((item) => item.key);
    expect(keys).not.toContain("users");
    expect(keys).toHaveLength(8);
  });

  it("treats only coordinator and admin as staff", () => {
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("coordinator")).toBe(true);
    expect(isStaffRole("student")).toBe(false);
    expect(visibleNavItems("student")).toEqual([]);
  });

  it("matches the active section for list, detail and unknown paths", () => {
    expect(activeNavItem("/admin")?.key).toBe("dashboard");
    expect(activeNavItem("/admin/courses")?.key).toBe("courses");
    expect(activeNavItem("/admin/courses/42")?.key).toBe("courses");
    expect(activeNavItem("/admin/unknown")).toBeNull();
  });

  it("blocks Coordinators from /admin/users and allows Admins", () => {
    expect(canAccessAdminPath("coordinator", "/admin/users")).toBe(false);
    expect(canAccessAdminPath("coordinator", "/admin/registrations/ENR-1")).toBe(true);
    expect(canAccessAdminPath("admin", "/admin/users")).toBe(true);
    expect(canAccessAdminPath("student", "/admin")).toBe(false);
  });
});
