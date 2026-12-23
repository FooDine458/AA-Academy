import type { AdminPaymentDetail, PaymentType, Quote } from "@/lib/api/phase2";

import { readRegistrations, writeRegistrations } from "../registrations-store";
import { seedPayments } from "./payments-seed";
import { mockStore } from "./store";

// Here, not in ./payments: Finance's decision in ./payments reaches back into this file.
export const paymentsStore = mockStore("payments", seedPayments);

export const inReview = (p: AdminPaymentDetail) =>
  p.status === "pending_verification" || p.status === "under_review";

let queue: Promise<unknown> = Promise.resolve();
/** One write at a time, so a double click cannot make two payments or settle one twice. */
export function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

export async function setEnrollment(
  reference: string,
  status: "confirmed" | "cancelled",
  from: string[] = ["pending"],
) {
  await writeRegistrations(
    (await readRegistrations()).map((r) =>
      r.reference === reference && from.includes(r.status)
        ? { ...r, status, updatedAt: new Date().toISOString() }
        : r,
    ),
  );
}

// One pay link per order. The attempts are in `paymentsStore`, so Finance sees them too.
export type StoredOrder = {
  payToken: string;
  type: PaymentType;
  reference: string;
  title: string;
  courseCode: string | null;
  startsAt: string | null;
  /** Stored when the order is made: later price changes never alter it. */
  quote: Quote;
  payBy: string;
  payer: { name: string; email: string; studentId: string };
  membershipId: string | null;
  /** Attempts, oldest first. Not found by `reference`: a join and its renewals share one. */
  paymentIds: string[];
  closed: boolean;
};

export const membershipQuote = (priceCents: number): Quote => ({
  kind: "membership",
  currency: "USD",
  lines: [
    {
      courseCode: null,
      title: "Monthly membership",
      quantity: 1,
      unitPriceCents: priceCents,
      discountCents: 0,
      totalCents: priceCents,
    },
  ],
  subtotalCents: priceCents,
  discountCents: 0,
  totalCents: priceCents,
  isMember: false,
  discounts: [],
  freeCourses: [],
});

/** Members whose bank transfer staff are checking; the payments are in payments-seed.ts. */
const checking = (paymentId: string, membershipId: string, name: string, student: string) => ({
  payToken: `demo-${membershipId}`,
  type: "membership" as const,
  reference: membershipId,
  title: "Monthly membership",
  courseCode: null,
  startsAt: null,
  quote: membershipQuote(1500),
  payBy: "2026-12-24T09:00:00+07:00",
  payer: {
    name,
    email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
    studentId: student,
  },
  membershipId,
  paymentIds: [paymentId],
  closed: false,
});
const seed: StoredOrder[] = [
  checking("PAY-2026-000019", "mem-000009", "Chan Sreymom", "STU-2026-00034"),
  checking("PAY-2026-000018", "mem-000008", "Ouk Rotha", "STU-2026-00030"),
];
export const ordersStore = mockStore<StoredOrder[]>("checkout-orders", seed);

export async function openOrder(order: Omit<StoredOrder, "payToken" | "paymentIds" | "closed">) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const payToken = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const stored = { ...order, payToken, paymentIds: [], closed: false };
  await ordersStore.write([stored, ...(await ordersStore.read())]);
  return stored;
}

export const isAttemptOf = (order: StoredOrder) => (p: AdminPaymentDetail) =>
  order.paymentIds.includes(p.id);

/**
 * Nothing more can be paid on this link: an attempt still waiting for money expires, and a
 * transfer already sent goes to Finance to be returned. Ask Bakong first (`settleAndClose`).
 */
export async function closeOrder(payToken: string) {
  const orders = await ordersStore.read();
  const order = orders.find((o) => o.payToken === payToken);
  if (!order) return;
  await ordersStore.write(orders.map((o) => (o === order ? { ...o, closed: true } : o)));
  await expirePending(order);
  await moveAttempts(order, "pending_verification", "under_review");
}

export const expirePending = (order: StoredOrder) => moveAttempts(order, "pending", "expired");

async function moveAttempts(
  order: StoredOrder,
  from: AdminPaymentDetail["status"],
  to: "expired" | "under_review",
) {
  const mine = isAttemptOf(order);
  const at = new Date().toISOString();
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) =>
      mine(p) && p.status === from
        ? {
            ...p,
            status: to,
            events: [
              ...p.events,
              { id: crypto.randomUUID(), at, type: to, actor: null, note: null },
            ],
          }
        : p,
    ),
  );
}
