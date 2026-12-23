import { apiFetch } from "@/lib/api/client";
import type { Quote } from "@/lib/api/phase2";

import type { GroupInput } from "./schema";

export type GroupResult = {
  id: string;
  status: "pending_approval" | "quote_requested";
  quote: Quote | null;
};

export const registerGroup = (input: GroupInput & { locale: string }) =>
  apiFetch<GroupResult>("/group-registrations", { method: "POST", body: JSON.stringify(input) });

export const groupHref = (code?: string) =>
  code ? `/enroll/group?course=${encodeURIComponent(code)}` : "/enroll/group";
