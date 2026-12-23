import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { courses } from "@/features/catalog/data";
import type { CheckoutOrder } from "@/features/checkout/api";
import { proofProblem, transferSchema } from "@/features/checkout/schema";
import type { AdminRegistration } from "@/lib/api/client";
import type { AdminPaymentDetail, EnrollmentPaymentStatus, PaymentMethod } from "@/lib/api/phase2";

import { readRegistrations } from "../registrations-store";
import {
  closeOrder,
  expirePending,
  inReview,
  isAttemptOf,
  oneAtATime,
  openOrder,
  ordersStore,
  paymentsStore,
  setEnrollment,
  type StoredOrder,
} from "./checkout-store";
import { seatQuote } from "./course-prices";
import { isMember, membershipOrderClosed, membershipPaid } from "./memberships";
import { fieldErrors, mockStore, problem } from "./store";
import { readSettings } from "./system";

/*
 * Mock Bakong: the money arrives 10 seconds after a QR code is made. The payer's email picks
 * another ending: mismatch@example.com pays the wrong amount, unpaid@example.com never pays (its
 * code lasts one minute), bakongdown@example.com cannot get a code, and late@example.com pays the
 * code even after switching to a transfer or cancelling. A bank transfer waits for
 * the Accountant to approve or reject it on the Finance screens.
 */
const PAYS_AFTER_MS = 10_000;
const NEVER_PAYS = "unpaid@example.com";
const PAYS_LATE = "late@example.com";

const DEMO_BANK = {
  bankName: "Demo Bank (not real)",
  accountName: "A&A Academy demo account",
  accountNumber: "000 000 000",
};
const UPLOAD_STORE = "/dev/mock-uploads";
/** Which pay link each proof key was made for. */
const proofKeys = mockStore<{ proofKey: string; payToken: string }[]>("payment-proofs", []);

const qrExpiry = (order: StoredOrder, createdAt: string) =>
  new Date(
    Math.min(
      Date.parse(order.payBy),
      Date.parse(createdAt) + (order.payer.email === NEVER_PAYS ? 60_000 : 300_000),
    ),
  ).toISOString();

// Not a scannable code on purpose. The real API sends a PNG.
const DEMO_QR = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" font-family="sans-serif" text-anchor="middle"><rect width="200" height="200" fill="#fff"/><g fill="none" stroke="#252422" stroke-width="10"><path d="M15 15h45v45H15zM140 15h45v45h-45zM15 140h45v45H15z"/></g><text x="100" y="100" font-size="24" font-weight="700" fill="#252422">DEMO QR</text><text x="100" y="122" font-size="12" fill="#252422">No real payment</text></svg>`,
)}`;

/** Makes the order for a new enrollment, or null when nothing is due. */
export async function openEnrollmentOrder(
  registration: AdminRegistration,
  sessionEmail: string | null,
) {
  const course = courses.find((c) => c.code === registration.courseCode)!;
  const settings = await readSettings();
  // The session decides the member price, never the email typed in the form.
  const asMember = sessionEmail !== null && (await isMember(sessionEmail));
  const { quote } = await seatQuote(course.code, asMember, registration.enrolledAt);
  if (quote.totalCents === 0) return null;
  const { reference, name, email, studentId } = registration;
  return openOrder({
    type: "enrollment",
    reference,
    title: course.title,
    courseCode: course.code,
    startsAt: course.startsAt,
    quote,
    payBy: new Date(Date.now() + settings.khqrHoldMinutes * 60_000).toISOString(),
    payer: { name, email, studentId },
    membershipId: null,
  });
}

/** The attempt that speaks for the order: a paid one, else one in review, else the latest. */
async function latest(order: StoredOrder) {
  const attempts = (await paymentsStore.read()).filter(isAttemptOf(order));
  return (
    attempts.find((p) => p.status === "paid" || p.status === "partially_refunded") ??
    attempts.find(inReview) ??
    attempts.find((p) => p.status === "refunded" || p.status === "failed") ??
    attempts.find((p) => p.id === order.paymentIds.at(-1)) ??
    null
  );
}

function statusOf(order: StoredOrder, payment: AdminPaymentDetail | null): EnrollmentPaymentStatus {
  if (payment && payment.status !== "pending" && payment.status !== "expired")
    return payment.status;
  return order.closed ? "expired" : "pending";
}

/** What the backend's status check does: asks "Bakong", then applies the result once. */
export async function checkOrder(order: StoredOrder) {
  const now = Date.now();
  if (order.payer.email === PAYS_LATE) {
    const late = (await paymentsStore.read()).find(
      (p) =>
        isAttemptOf(order)(p) &&
        p.method === "khqr" &&
        p.status === "expired" &&
        now >= Date.parse(p.createdAt) + PAYS_AFTER_MS,
    );
    if (late) {
      await expirePending(order);
      await receive(order, late);
    }
  }
  const payment = await latest(order);
  if (statusOf(order, payment) !== "pending") return;
  if (payment?.status === "pending" && payment.method === "khqr") {
    const paidAt = Date.parse(payment.createdAt) + PAYS_AFTER_MS;
    if (order.payer.email !== NEVER_PAYS && now >= paidAt) return receive(order, payment);
    if (now >= Date.parse(qrExpiry(order, payment.createdAt))) await expirePending(order);
  }
  const cancelledByStaff =
    order.type === "enrollment" &&
    (await readRegistrations()).find((r) => r.reference === order.reference)?.status ===
      "cancelled";
  if (now < Date.parse(order.payBy) && !cancelledByStaff) return;
  await closeOrder(order.payToken);
  if (order.type === "enrollment") await setEnrollment(order.reference, "cancelled");
  if (order.membershipId) await membershipOrderClosed(order.membershipId, order.payToken);
}

/** For a cancellation: money that already arrived is recorded before the link closes. */
export async function settleAndClose(payToken: string) {
  const order = await findOrder(payToken);
  if (!order || order.closed) return;
  await checkOrder(order);
  await closeOrder(payToken);
}

/** Orders past their last day to pay: asks Bakong a last time, then releases the seat. */
export async function settleDueOrders() {
  const due = (o: StoredOrder) =>
    !o.closed && o.type === "enrollment" && Date.parse(o.payBy) <= Date.now();
  if (!(await ordersStore.read()).some(due)) return;
  await oneAtATime(async () => {
    for (const order of (await ordersStore.read()).filter(due)) await checkOrder(order);
  });
}

async function receive(order: StoredOrder, payment: AdminPaymentDetail) {
  const at = new Date().toISOString();
  const event = (
    type: AdminPaymentDetail["events"][number]["type"],
    note: string | null = null,
  ) => ({
    id: crypto.randomUUID(),
    at,
    type,
    actor: null,
    note,
  });
  const wrongAmount = order.payer.email === "mismatch@example.com";
  const exact = !wrongAmount && payment.status === "pending";
  const receivedCents = wrongAmount ? payment.amountCents - 100 : payment.amountCents;
  const document = (kind: "invoice" | "receipt", prefix: string) => ({
    id: `${payment.id}-${prefix}`,
    kind,
    number: `${prefix}-${payment.id.slice(4)}`,
    issuedAt: at,
    amountCents: payment.amountCents,
  });
  const received = {
    providerReference: `BKG-DEMO-${payment.id.slice(-6)}`,
    received: { amount: (receivedCents / 100).toFixed(2), currency: "USD" },
  };
  const updated: AdminPaymentDetail = exact
    ? {
        ...payment,
        ...received,
        status: "paid",
        paidAt: at,
        refundableCents: payment.amountCents,
        policyRefundCents: payment.amountCents,
        enrollments: payment.enrollments.map((e) => ({ ...e, status: "confirmed" })),
        documents: [document("invoice", "INV"), document("receipt", "RCP")],
        events: [...payment.events, event("status_check"), event("paid")],
      }
    : {
        ...payment,
        ...received,
        status: "under_review",
        events: [
          ...payment.events,
          event("status_check"),
          event(
            "under_review",
            wrongAmount
              ? "The amount received differs from the amount due"
              : "The money arrived after this attempt had ended",
          ),
        ],
      };
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) => (p.id === payment.id ? updated : p)),
  );
  if (!exact) return;
  if (order.type === "enrollment") await setEnrollment(order.reference, "confirmed");
  if (order.membershipId) await membershipPaid(order.membershipId, updated);
}

async function view(payToken: string): Promise<CheckoutOrder> {
  const order = (await ordersStore.read()).find((o) => o.payToken === payToken)!;
  const payment = await latest(order);
  const paymentStatus = statusOf(order, payment);
  const { type, reference, title, courseCode, startsAt, quote } = order;
  const open = paymentStatus === "pending";
  return {
    type,
    reference,
    title,
    courseCode,
    startsAt,
    quote,
    paymentStatus,
    payBy: open ? order.payBy : null,
    methods: open ? ["khqr", "bank_transfer"] : [],
    payment: payment && {
      id: payment.id,
      method: payment.method,
      status: payment.status,
      amountCents: payment.amountCents,
      currency: "USD",
      createdAt: payment.createdAt,
      khqr:
        payment.method === "khqr"
          ? {
              qrImage: DEMO_QR,
              merchantName: "Ann & Associates Academy (demo)",
              deeplink: null,
              expiresAt: qrExpiry(order, payment.createdAt),
            }
          : null,
      bankAccount: payment.method === "bank_transfer" ? DEMO_BANK : null,
    },
  };
}

const findOrder = async (payToken: unknown) =>
  (await ordersStore.read()).find((o) => o.payToken === payToken);
const answer = async (order: StoredOrder, status = 200) =>
  HttpResponse.json({ order: await view(order.payToken) }, { status });

/** A single enrollment keeps its seat longer for a transfer; no hold is ever shortened. */
async function transferPayBy(order: StoredOrder) {
  const enrolledAt =
    order.type === "enrollment"
      ? (await readRegistrations()).find((r) => r.reference === order.reference)?.enrolledAt
      : undefined;
  if (!enrolledAt) return order.payBy;
  const { transferHoldHours } = await readSettings();
  const until = Date.parse(enrolledAt) + transferHoldHours * 3_600_000;
  return until > Date.parse(order.payBy) ? new Date(until).toISOString() : order.payBy;
}

async function startPayment(order: StoredOrder, method: PaymentMethod) {
  await checkOrder(order);
  const { paymentStatus, payment } = await view(order.payToken);
  if (paymentStatus === "paid") return problem(409, "already_paid");
  if (paymentStatus === "pending_verification" || paymentStatus === "under_review")
    return problem(409, "payment_in_review");
  if (paymentStatus !== "pending") return problem(409, "hold_expired");
  if (payment?.status === "pending" && payment.method === method) return answer(order);
  if (method === "khqr" && order.payer.email === "bakongdown@example.com")
    return problem(502, "provider_unavailable");

  await expirePending(order);
  const payments = await paymentsStore.read();
  const number = Math.max(...payments.map((p) => Number(p.id.slice(-6)))) + 1;
  const id = `PAY-2026-${String(number).padStart(6, "0")}`;
  const at = new Date().toISOString();
  const { type, reference, title, courseCode, quote, payer } = order;
  const created: AdminPaymentDetail = {
    id,
    type,
    reference,
    title,
    courseCode,
    status: "pending",
    method,
    amountCents: quote.totalCents,
    refundedCents: 0,
    currency: "USD",
    payerName: payer.name,
    payerEmail: payer.email,
    studentId: payer.studentId,
    refundDue: false,
    createdAt: at,
    paidAt: null,
    quote,
    enrollments: type === "enrollment" ? [{ reference, name: payer.name, status: "pending" }] : [],
    providerReference: null,
    transferReference: null,
    proofUrl: null,
    received: null,
    refundableCents: 0,
    policyRefundCents: 0,
    providerRefundAvailable: method === "khqr",
    documents: [],
    refunds: [],
    events: [{ id: crypto.randomUUID(), at, type: "created", actor: null, note: null }],
  };
  const payBy = method === "bank_transfer" ? await transferPayBy(order) : order.payBy;
  await paymentsStore.write([...payments, created]);
  await ordersStore.write(
    (await ordersStore.read()).map((o) =>
      o.payToken === order.payToken ? { ...o, payBy, paymentIds: [...o.paymentIds, id] } : o,
    ),
  );
  return answer(order, 201);
}

/** The attempt a transfer can be reported on, or null. */
async function openTransfer(order: StoredOrder) {
  const payment = await latest(order);
  return statusOf(order, payment) === "pending" &&
    payment?.status === "pending" &&
    payment.method === "bank_transfer"
    ? payment
    : null;
}

async function submitTransfer(order: StoredOrder, body: unknown) {
  await checkOrder(order);
  if (statusOf(order, await latest(order)) === "expired") return problem(409, "hold_expired");
  // checkOrder may have just closed it, which the copy in `order` does not show.
  const fresh = (await findOrder(order.payToken))!;
  if (fresh.closed) return problem(409, "hold_expired");
  const payment = await openTransfer(fresh);
  if (!payment) return problem(409, "invalid_status");

  const parsed = transferSchema.safeParse(body);
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0]!;
    return fieldErrors({ [String(path[0])]: message });
  }
  const { transferReference, proofKey } = parsed.data;
  let proofUrl: string | null = null;
  if (proofKey !== undefined) {
    const known = (await proofKeys.read()).some(
      (p) => p.proofKey === proofKey && p.payToken === order.payToken,
    );
    proofUrl = `${UPLOAD_STORE}/${proofKey}`;
    if (!known || !(await fetch(proofUrl, { cache: "no-store" })).ok)
      return fieldErrors({ proofKey: "proofInvalid" });
  }

  const at = new Date().toISOString();
  const updated: AdminPaymentDetail = {
    ...payment,
    status: "pending_verification",
    transferReference,
    proofUrl,
    events: [
      ...payment.events,
      { id: crypto.randomUUID(), at, type: "transfer_submitted", actor: null, note: null },
    ],
  };
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) => (p.id === payment.id ? updated : p)),
  );
  return answer(order);
}

type Body = { payToken?: unknown; [key: string]: unknown };
const readBody = async (request: Request) =>
  ((await request.json().catch(() => null)) ?? {}) as Body;
const noLink = () => problem(404, "pay_link_not_found");

export const checkoutHandlers: RequestHandler[] = [
  http.get("/api/pay/:payToken", async ({ params }) => {
    await delay(300);
    return oneAtATime(async () => {
      const order = await findOrder(params.payToken);
      if (!order) return noLink();
      await checkOrder(order);
      return answer(order);
    });
  }),

  http.post("/api/payments", async ({ request }) => {
    const { payToken, method } = await readBody(request);
    if (method !== "khqr" && method !== "bank_transfer")
      return fieldErrors({ method: "methodInvalid" });
    await delay(400);
    return oneAtATime(async () => {
      const order = await findOrder(payToken);
      return order ? startPayment(order, method) : noLink();
    });
  }),

  http.post("/api/uploads/payment-proof", async ({ request }) => {
    const { payToken, contentType, size } = await readBody(request);
    await delay(300);
    return oneAtATime(async () => {
      const order = await findOrder(payToken);
      if (!order) return noLink();
      await checkOrder(order);
      const fresh = (await findOrder(order.payToken))!;
      if (fresh.closed || !(await openTransfer(fresh))) return problem(409, "invalid_status");
      if (proofProblem({ type: String(contentType), size: Number(size) }))
        return problem(400, "proof_invalid");
      const proofKey = crypto.randomUUID();
      await proofKeys.write([...(await proofKeys.read()), { proofKey, payToken: order.payToken }]);
      return HttpResponse.json({ uploadUrl: `${UPLOAD_STORE}/${proofKey}`, proofKey });
    });
  }),

  http.post("/api/payments/transfer", async ({ request }) => {
    const body = await readBody(request);
    await delay(400);
    return oneAtATime(async () => {
      const order = await findOrder(body.payToken);
      return order ? submitTransfer(order, body) : noLink();
    });
  }),
];
