import type { AdminUser } from "@/lib/api/client";

// T5.2 mock staff accounts. Fake data only; the two seeded logins use password123.
export type MockStaffAccount = AdminUser & { password: string };

export const seedStaffAccounts: MockStaffAccount[] = [
  {
    id: "usr-2026-00001",
    name: "SOK Malis",
    email: "admin@example.com",
    role: "admin",
    createdAt: "2026-12-10T09:00:00+07:00",
    password: "password123",
  },
  {
    id: "usr-2026-00002",
    name: "MEAS Sokha",
    email: "coordinator@example.com",
    role: "coordinator",
    createdAt: "2026-12-11T10:30:00+07:00",
    password: "password123",
  },
  {
    id: "usr-2026-00003",
    name: "HENG Vibol",
    email: "vibol.heng@example.com",
    role: "admin",
    createdAt: "2026-12-12T14:15:00+07:00",
    password: "password123",
  },
  {
    id: "usr-2026-00004",
    name: "LY Sreymom",
    email: "sreymom.ly@example.com",
    role: "coordinator",
    createdAt: "2026-12-15T08:45:00+07:00",
    password: "password123",
  },
];

export const publicStaffUser = (user: MockStaffAccount): AdminUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});
