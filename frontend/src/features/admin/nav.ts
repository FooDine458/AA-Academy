import {
  BarChart3Icon,
  BookOpenIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  GraduationCapIcon,
  InboxIcon,
  LayoutDashboardIcon,
  PresentationIcon,
  UserCogIcon,
  type LucideIcon,
} from "lucide-react";

import type { SessionUser } from "@/lib/api/client";

// T5.1: admin sidebar. Phase 1 roles: Admin sees every item; Coordinator sees all except Users.
export type StaffRole = Exclude<SessionUser["role"], "student">;

export type AdminNavKey =
  | "dashboard"
  | "registrations"
  | "courses"
  | "students"
  | "trainers"
  | "events"
  | "inquiries"
  | "reports"
  | "users";

export type AdminNavItem = {
  key: AdminNavKey;
  href: string;
  Icon: LucideIcon;
  adminOnly?: boolean;
};

export const adminNav: readonly AdminNavItem[] = [
  { key: "dashboard", href: "/admin", Icon: LayoutDashboardIcon },
  { key: "registrations", href: "/admin/registrations", Icon: ClipboardListIcon },
  { key: "courses", href: "/admin/courses", Icon: BookOpenIcon },
  { key: "students", href: "/admin/students", Icon: GraduationCapIcon },
  { key: "trainers", href: "/admin/trainers", Icon: PresentationIcon },
  { key: "events", href: "/admin/events", Icon: CalendarDaysIcon },
  { key: "inquiries", href: "/admin/inquiries", Icon: InboxIcon },
  { key: "reports", href: "/admin/reports", Icon: BarChart3Icon },
  { key: "users", href: "/admin/users", Icon: UserCogIcon, adminOnly: true },
] as const;

/** Only staff roles may enter /admin; students are rejected even with a valid session. */
export function isStaffRole(role: SessionUser["role"]): role is StaffRole {
  return role === "coordinator" || role === "admin";
}

/** Sidebar items visible to a role. */
export function visibleNavItems(role: StaffRole | SessionUser["role"]) {
  if (!isStaffRole(role)) return [];
  return adminNav.filter((item) => !item.adminOnly || role === "admin");
}

/** Matched sidebar item for a pathname, including future detail routes (e.g. /admin/courses/123). */
export function activeNavItem(pathname: string) {
  return (
    adminNav.find((item) =>
      item.href === "/admin"
        ? pathname === "/admin" || pathname === "/admin/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? null
  );
}

/** Admin-only routes (currently Users) are blocked for Coordinators even by typing the URL. */
export function canAccessAdminPath(role: SessionUser["role"], pathname: string) {
  if (!isStaffRole(role)) return false;
  const item = activeNavItem(pathname);
  if (!item) return true;
  return !item.adminOnly || role === "admin";
}
