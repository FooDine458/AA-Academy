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
