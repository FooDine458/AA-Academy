import { features, type Features } from "@/lib/features";

// P2.0-08: the permission tables of PLAN.md (Phase 1) and PLAN-PHASES-2-4.md (Phase 2) in one place,
// used by menus, route guards and the API mocks. The API enforces the same rules.
// Subscriber is not a role here: it is a student with an active membership and the same permissions.
export const STAFF_ROLES = ["trainer", "coordinator", "finance", "admin", "super_admin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = "student" | StaffRole;

const permissions = {
  // Phase 1. academy.manage: dashboard, courses, students, trainers, events, inquiries, reports
  "academy.manage": ["coordinator", "admin"],
  "courses.publish": ["admin"], // also archive and remove (D4)
  // Phase 2
  "own.pay": ["student"],
  "own.records": ["student"],
  "own.batches": ["trainer"],
  "attendance.mark": ["trainer", "coordinator", "admin"], // a trainer only for assigned batches (API)
  "batches.manage": ["coordinator", "admin"],
  "promotions.manage": ["admin"],
  "memberships.manage": ["admin"],
  "groups.approve": ["admin"],
  "finance.view": ["finance", "admin"],
  "finance.manage": ["finance"],
  "certificates.view": ["coordinator", "admin"],
  "certificates.manage": ["admin"],
  "accounts.manage": ["admin", "super_admin"],
  "system.manage": ["super_admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission) {
  return (permissions[permission] as readonly Role[]).includes(role);
}

/** Only staff roles may enter /admin. An unknown role from the API is not staff. */
export function isStaffRole(role: Role): role is StaffRole {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

/**
 * Roles whose accounts this person may remove. Until the Super Admin screens are on, an Admin manages
 * every role but Super Admin (an extension of Phase 1), so no account is left without a manager.
 */
export function removableRoles(role: Role, flags: Features = features): StaffRole[] {
  if (role === "super_admin") return [...STAFF_ROLES];
  if (role !== "admin") return [];
  return flags.system ? ["trainer", "coordinator"] : ["trainer", "coordinator", "finance", "admin"];
}

/** Roles this person may give a new account. Trainers get theirs by invitation instead (P2.1-08). */
export function assignableRoles(role: Role, flags: Features = features) {
  return removableRoles(role, flags).filter(
    (target) => target !== "trainer" && (target !== "finance" || flags.payments),
  );
}
