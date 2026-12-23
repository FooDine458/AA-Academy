import { apiFetch } from "@/lib/api/client";
import type { Person } from "@/lib/api/phase2";

import type { PlanPriceInput, Settings } from "./schema";

export type SettingsResponse = {
  settings: Settings;
  updatedAt: string | null;
  updatedBy: Person | null;
};
export type PlanPrice = { priceCents: number; effectiveFrom: string; createdBy: Person };
export type MembershipPlanResponse = {
  plan: { name: string; interval: "month"; prices: PlanPrice[] };
};

export const getSettings = () => apiFetch<SettingsResponse>("/admin/settings");
export const updateSettings = (input: Partial<Settings>) =>
  apiFetch<SettingsResponse>("/admin/settings", { method: "PATCH", body: JSON.stringify(input) });
export const getMembershipPlan = () => apiFetch<MembershipPlanResponse>("/admin/membership-plan");
export const addPlanPrice = (input: PlanPriceInput) =>
  apiFetch<MembershipPlanResponse>("/admin/membership-plan/prices", {
    method: "POST",
    body: JSON.stringify(input),
  });
