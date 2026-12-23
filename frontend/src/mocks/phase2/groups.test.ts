import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminGroupRegistration, GroupDetailData } from "@/features/admin/groups/api";

import { groupStore } from "./groups";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const BASE = "/admin/group-registrations";
const path = (n: number) => `${BASE}/GRP-2026-00000${n}`;
type Body = { code?: string; seatsLeft?: number; emails?: string[]; errors?: object };
const post = (n: number, action: "approve" | "reject", body: unknown = {}) =>
  callApi<Body & { groupRegistration: AdminGroupRegistration }>(
    "admin",
    "POST",
    `${path(n)}/${action}`,
    body,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T09:00:00+07:00") });
  stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("group registration mock", () => {
  it("lets only the Administrator in", async () => {
    const calls = [
      ["GET", BASE],
      ["GET", path(1)],
      ["POST", `${path(1)}/approve`],
      ["POST", `${path(1)}/reject`],
    ] as const;
    for (const [method, url] of calls) {
      for (const role of ["trainer", "coordinator", "finance", "student"] as const) {
        expect((await callApi(role, method, url)).status).toBe(403);
      }
      expect((await callApi(null, method, url)).status).toBe(401);
    }
  });

  it("lists newest first with status counts and filters", async () => {
    type List = {
      groupRegistrations: AdminGroupRegistration[];
      statusCounts: Record<string, number>;
    };
    const list = async (query = "") => (await callApi<List>("admin", "GET", BASE + query)).body;
    const ids = (body: List) => body.groupRegistrations.map((g) => Number(g.id.slice(-1)));
    expect(ids(await list())).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const quotes = await list("?status=quote_requested");
    expect(quotes.groupRegistrations).toMatchObject([{ attendeeCount: 24, totalCents: null }]);
    expect(quotes.statusCounts.pending_approval).toBe(4);
    const inCourse = await list("?course=TAX2701-101");
    expect(ids(inCourse)).toEqual([1]);
    expect(inCourse.statusCounts).toMatchObject({ pending_approval: 1, quote_requested: 0 });
  });

  it("expires an unpaid hold after 48 hours and releases its seats", async () => {
    await post(1, "approve");
    const held = await callApi<GroupDetailData>("admin", "GET", path(1));
    vi.setSystemTime(new Date("2026-12-24T09:00:01+07:00"));
    const { body } = await callApi<GroupDetailData>("admin", "GET", path(1));
    expect(body.groupRegistration.status).toBe("expired");
    expect(body.seatsLeft).toBe(held.body.seatsLeft + 3);
  });

  it("approves once, holds seats and writes the audit log", async () => {
    const before = await callApi<GroupDetailData>("admin", "GET", path(1));
    const { body } = await post(1, "approve");
    expect(body.groupRegistration.status).toBe("awaiting_payment");
    const after = await callApi<GroupDetailData>("admin", "GET", path(1));
    expect(after.body.seatsLeft).toBe(before.body.seatsLeft - 3);
    expect(after.body.attendees.every((a) => a.reference)).toBe(true);
    expect((await auditStore.read())[0]).toMatchObject({ objectId: "GRP-2026-000001" });
    expect((await post(1, "approve")).body.code).toBe("invalid_status");
  });

  it("refuses enrolled attendees, full and closed batches", async () => {
    expect((await post(2, "approve")).body).toEqual({
      code: "already_enrolled",
      emails: ["vuthy.tep@example.com"],
    });
    expect((await post(3, "approve")).body).toEqual({ code: "course_full", seatsLeft: 0 });
    expect((await post(4, "approve")).body.code).toBe("registration_closed");
  });

  it("marks a zero total paid", async () => {
    const all = await groupStore.read();
    all[0].totalCents = 0;
    await groupStore.write(all);
    expect((await post(1, "approve")).body.groupRegistration.status).toBe("paid");
  });

  it("needs a reason to reject, and also closes quote requests", async () => {
    expect((await post(5, "reject", { reason: " " })).body.errors).toEqual({
      reason: "reasonRequired",
    });
    expect((await post(5, "reject", { reason: "x".repeat(501) })).body.errors).toEqual({
      reason: "reasonTooLong",
    });
    const { body } = await post(5, "reject", { reason: "No dates suit" });
    expect(body.groupRegistration).toMatchObject({ status: "rejected", reason: "No dates suit" });
    expect((await post(7, "reject", { reason: "Late" })).status).toBe(409);
  });
});
