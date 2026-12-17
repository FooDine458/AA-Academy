import type { LoginInput, RegisterRequest } from "@/features/auth/schema";
import type { InquiryInput } from "@/features/contact/schema";

// Every fetch goes through here (CLAUDE.md). Types are hand-written until backend/openapi.json exists (pnpm api:types).
export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`API ${status}`);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled") {
    await (
      await import("@/mocks/browser")
    ).ready;
  }
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...init?.headers },
  });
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
