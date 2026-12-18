import type { ProfileInput } from "@/features/account/schema";
import type { CreateStaffInput } from "@/features/admin/users/schema";
import type { LoginInput, RegisterRequest } from "@/features/auth/schema";
import type { InquiryInput } from "@/features/contact/schema";
import type { EnrollmentInput } from "@/features/enrollment/schema";
import { isProtectedPath, loginUrl } from "@/lib/auth/routes";

// Every fetch goes through here (CLAUDE.md). Types are hand-written until backend/openapi.json exists (pnpm api:types).
export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`API ${status}`);
  }
}

// Auth flow calls never trigger a refresh: their 401s are answers, not expired sessions.
const NO_REFRESH = /^\/auth\/(?!me$)/;
let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: parallel 401s share it. */
function refreshSession() {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", credentials: "include" })
    .then(
      (r) => r.ok,
      () => false,
    )
    .finally(() => (refreshing = null));
  return refreshing;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled") {
    await (
      await import("@/mocks/browser")
    ).ready;
  }
  const send = () =>
    fetch(`/api${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...init?.headers },
    });
  let res = await send();
  // T4.4: the access cookie lasts 15 minutes; renew it once, then give up.
  if (res.status === 401 && !NO_REFRESH.test(path)) {
    if (await refreshSession()) res = await send();
    if (res.status === 401 && typeof window !== "undefined" && isProtectedPath(location.pathname)) {
      location.assign(loginUrl(location.pathname, location.search));
    }
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export function submitInquiry(input: InquiryInput & { locale: string }) {
  return apiFetch<{ id: string }>("/inquiries", { method: "POST", body: JSON.stringify(input) });
}

// Auth (T4.3). Proposed in docs/progress.md until T4.1 adds them to the contract.
// Tokens arrive as httpOnly cookies; nothing here reads or stores them.
const post = <T = unknown>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) });

export const login = (input: LoginInput) => post("/auth/login", input);
export const registerAccount = (input: RegisterRequest & { locale: string }) =>
  post("/auth/register", input);
export const verifyEmail = (token: string) => post("/auth/verify-email", { token });
export const resendVerification = (email: string, locale: string) =>
  post("/auth/verify-email/resend", { email, locale });
export const forgotPassword = (email: string, locale: string) =>
  post("/auth/forgot-password", { email, locale });
export const resetPassword = (token: string, password: string) =>
  post("/auth/reset-password", { token, password });

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "student" | "coordinator" | "admin";
};
export const getMe = () => apiFetch<{ user: SessionUser }>("/auth/me");
export const logout = () => post("/auth/logout", {});

// Enrollment and student profile (T4.6). Proposed in docs/progress.md until T4.1/T4.7.
export type StudentProfile = {
  studentId: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  position: string;
};
export const getProfile = () => apiFetch<{ profile: StudentProfile }>("/me/profile");
export const updateProfile = (input: ProfileInput) =>
  apiFetch<{ profile: StudentProfile }>("/me/profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });

export type EnrollmentResult = {
  reference: string;
  studentId: string;
};
export const enroll = (input: EnrollmentInput & { locale: string }) =>
  post<EnrollmentResult>("/enrollments", input);

// Student account (T4.8) and linking past guest enrollments (T4.9).
export type EnrollmentStatus = "confirmed" | "pending" | "cancelled";
export type StudentEnrollment = {
  reference: string;
  courseCode: string;
  courseTitle: string;
  category: "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";
  mode: "in_person" | "hybrid" | "online_live";
  startsAt: string;
  endsAt: string;
  venue: string;
  fee: number;
  status: EnrollmentStatus;
  enrolledAt: string;
};
export const getMyEnrollments = () =>
  apiFetch<{ enrollments: StudentEnrollment[] }>("/me/enrollments");

// Admin staff accounts (T5.2). Admin only: Coordinators and students get 403.
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "coordinator" | "admin";
  createdAt: string;
};
export const getStaffUsers = () => apiFetch<{ users: AdminUser[] }>("/admin/users");
export const createStaffUser = (input: CreateStaffInput) =>
  post<{ user: AdminUser }>("/admin/users", input);
export const deleteStaffUser = (id: string) =>
  apiFetch<null>(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });

export type LinkRequestResult = { sentTo: string; expiresInSeconds: number };
export const requestEnrollmentLink = () =>
  post<LinkRequestResult>("/me/link-enrollments/request", {});
export type LinkConfirmResult = { linked: number };
export const confirmEnrollmentLink = (code: string) =>
  post<LinkConfirmResult>("/me/link-enrollments/confirm", { code });
