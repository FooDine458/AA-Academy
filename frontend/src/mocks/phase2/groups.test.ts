import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminGroupRegistration, GroupDetailData } from "@/features/admin/groups/api";
import type { MyPayment } from "@/features/account/payments";
import type { CheckoutOrder } from "@/features/checkout/api";
import type { GroupResult } from "@/features/group-registration/api";
import { features } from "@/lib/features";
import type { AdminPayment, CoursePrice } from "@/lib/api/phase2";

import { readRegistrations } from "../registrations-store";
import { releasePayments, loadBatches } from "./batches-store";
import { setEnrollment } from "./checkout-store";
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
  // The public course answer shows live seats only with the trainer portal on.
  features.trainerPortal = true;
});
afterEach(() => {
  features.trainerPortal = false;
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

const people = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    name: `Attendee ${i + 1}`,
    email: `attendee${i + 1}@example.com`,
    phone: "012-000-200",
    organization: "",
    position: "",
  }));
const form = (count: number, courseCode = "TAX2701-101") => ({
  courseCode,
  organizer: {
    name: "Organizer",
    email: "student@example.com",
    phone: "012-000-201",
    organization: "",
  },
  attendees: people(count),
  attendeeCount: count,
  locale: "en",
});
const register = (body: unknown, as: "student" | "admin" | null = null) =>
  callApi<GroupResult & Body>(as, "POST", "/group-registrations", body);
const detail = async (id: string) =>
  (await callApi<GroupDetailData>("admin", "GET", `${BASE}/${id}`)).body;
const approve = (id: string) => callApi<Body>("admin", "POST", `${BASE}/${id}/approve`, {});
const checkout = async (id: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/demo-${id}`)).body.order;
const startPay = (id: string, method = "khqr") =>
  callApi(null, "POST", "/payments", { payToken: `demo-${id}`, method });
const publicSeats = async () =>
  (
    await callApi<{ course: CoursePrice & { seatsLeft: number } }>(
      null,
      "GET",
      "/courses/TAX2701-101",
    )
  ).body.course.seatsLeft;
const statuses = async (id: string) => {
  const refs = (await detail(id)).attendees.map((a) => a.reference);
  return (await readRegistrations()).filter((r) => refs.includes(r.reference)).map((r) => r.status);
};
const approved = async (count = 3) => {
  const { id } = (await register(form(count))).body;
  expect((await approve(id)).status).toBe(200);
  return id;
};

describe("public group registration", () => {
  it.each([
    [2, 5],
    [4, 5],
    [5, 10],
    [9, 10],
    [10, 15],
    [19, 15],
  ])("prices %i attendees at %i percent off", async (count, percent) => {
    const { status, body } = await register(form(count));
    expect(status).toBe(201);
    expect(body.status).toBe("pending_approval");
    const subtotal = 3500 * count;
    expect(body.quote?.totalCents).toBe(subtotal - Math.round((subtotal * percent) / 100));
    expect((await detail(body.id)).groupRegistration.totalCents).toBe(body.quote?.totalCents);
  });

  it("takes a quote request from 20, holds nothing and lists it first", async () => {
    const before = await publicSeats();
    const { body } = await register({ ...form(20), attendees: [] });
    expect(body).toEqual({ id: "GRP-2026-000010", status: "quote_requested", quote: null });
    expect(await publicSeats()).toBe(before);
    const list = await callApi<{ groupRegistrations: AdminGroupRegistration[] }>(
      "admin",
      "GET",
      BASE,
    );
    expect(list.body.groupRegistrations[0]?.id).toBe(body.id);
  });

  it("validates with full field paths", async () => {
    const bad = form(3);
    bad.attendees[2]!.email = "nope";
    expect((await register(bad)).body.errors).toEqual({ "attendees.2.email": "emailInvalid" });
    const twice = form(3);
    twice.attendees[2]!.email = "Attendee1@example.com";
    expect((await register(twice)).body.errors).toEqual({
      "attendees.2.email": "attendeeEmailDuplicate",
    });
  });

  it("refuses staff, unknown, closed and full courses", async () => {
    expect((await register(form(2), "admin")).status).toBe(403);
    expect((await register(form(2, "NOPE"))).body.code).toBe("course_not_found");
    expect((await register(form(2, "AI2601-101"))).body.code).toBe("registration_closed");
    expect((await register(form(2, "LAW2702-301"))).body.code).toBe("course_full");
  });
});

describe("paying for a group", () => {
  it("holds the seats, then confirms everyone by KHQR", async () => {
    const before = await publicSeats();
    const id = await approved();
    expect(await publicSeats()).toBe(before - 3);
    expect((await detail(id)).attendees.every((a) => !a.alreadyEnrolled)).toBe(true);
    const ids = (await readRegistrations()).map((r) => r.studentId);
    expect(new Set(ids.slice(0, 3)).size).toBe(3);

    await startPay(id);
    vi.setSystemTime(Date.now() + 11_000);
    expect((await checkout(id)).paymentStatus).toBe("paid");
    const done = await detail(id);
    expect(done.groupRegistration.status).toBe("paid");
    expect(done.paymentId).toMatch(/^PAY-/);
    expect(await statuses(id)).toEqual(["confirmed", "confirmed", "confirmed"]);
  });

  it("shows the payment to the organizer only", async () => {
    const listed = async (id: string) =>
      (
        await callApi<{ payments: MyPayment[] }>("student", "GET", "/me/payments")
      ).body.payments.some((p) => p.reference === id);
    const own = await approved();
    await startPay(own);
    expect(await listed(own)).toBe(true);

    // Here the signed-in student is only an attendee.
    const input = form(2, "HR2701-101");
    input.organizer.email = "organizer@example.com";
    input.attendees[0]!.email = "student@example.com";
    const { id } = (await register(input)).body;
    await approve(id);
    await startPay(id);
    expect(await listed(id)).toBe(false);
  });

  it("releases every seat when the hold ends", async () => {
    const before = await publicSeats();
    const id = await approved();
    vi.setSystemTime(Date.now() + 49 * 3_600_000);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect(await publicSeats()).toBe(before);
  });

  it("keeps the link open when one attendee is cancelled", async () => {
    const id = await approved();
    const reference = (await detail(id)).attendees[0]!.reference!;
    await setEnrollment(reference, "cancelled");
    await releasePayments(new Set([reference]));
    await loadBatches();
    expect((await checkout(id)).paymentStatus).toBe("pending");
    expect((await detail(id)).groupRegistration.status).toBe("awaiting_payment");
  });

  it("closes the link when the batch is cancelled and leaves waiting groups", async () => {
    const id = await approved();
    const waiting = (
      await register({
        ...form(2),
        attendees: people(4)
          .slice(2)
          .map((p) => ({ ...p, email: `w.${p.email}` })),
      })
    ).body.id;
    const batch = (await loadBatches()).courses.find((c) => c.code === "TAX2701-101")!;
    const cancelled = await callApi("admin", "POST", `/admin/batches/${batch.id}/status`, {
      status: "cancelled",
      reason: "No trainer",
    });
    expect(cancelled.status).toBe(200);
    expect((await checkout(id)).paymentStatus).toBe("expired");
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect((await detail(waiting)).groupRegistration.status).toBe("pending_approval");
    expect((await approve(waiting)).body.code).toBe("registration_closed");
  });

  it("approves once on a double click", async () => {
    const { id } = (await register(form(2))).body;
    const before = (await readRegistrations()).length;
    const [first, second] = await Promise.all([approve(id), approve(id)]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect((await readRegistrations()).length).toBe(before + 2);
  });

  it("expires the group when Finance rejects its transfer", async () => {
    const id = await approved();
    await startPay(id, "bank_transfer");
    await callApi(null, "POST", "/payments/transfer", {
      payToken: `demo-${id}`,
      transferReference: "DEMO-TRF-1",
    });
    expect((await detail(id)).groupRegistration.status).toBe("awaiting_payment");
    const found = await callApi<{ payments: AdminPayment[] }>(
      "finance",
      "GET",
      `/admin/payments?q=${id}&status=pending_verification`,
    );
    const rejected = await callApi(
      "finance",
      "POST",
      `/admin/payments/${found.body.payments[0]!.id}/verify`,
      { decision: "reject", reason: "No money arrived" },
    );
    expect(rejected.status).toBe(200);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
  });
});
