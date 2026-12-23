import { delay, http, HttpResponse, type RequestHandler } from "msw";

import type { MyPayment } from "@/features/account/payments";

import { checkOrder } from "./checkout";
import { oneAtATime, ordersStore, paymentsStore } from "./checkout-store";
import { membershipStore } from "./memberships";
import { pageOf, requirePermission } from "./store";

const day = (iso: string) => iso.slice(0, 10);

export const myPaymentsHandlers: RequestHandler[] = [
  http.get("/api/me/payments", async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    // Settle codes that were paid or ran out since the last look.
    for (const order of await ordersStore.read())
      if (order.payer.email === me.email && !order.closed)
        await oneAtATime(() => checkOrder(order));

    const orders = await ordersStore.read();
    const now = Date.now();
    const saved = (await paymentsStore.read())
      .filter((p) => p.payerEmail === me.email)
      .map((p): MyPayment => {
        // Only the newest attempt of an order that can still be paid gets the link.
        const order = orders.find((o) => o.paymentIds.at(-1) === p.id);
        const open = order && !order.closed && Date.parse(order.payBy) > now;
        return {
          id: p.id,
          type: p.type,
          reference: p.reference,
          title: p.title,
          method: p.method,
          status: p.status,
          amountCents: p.amountCents,
          refundedCents: p.refundedCents,
          currency: "USD",
          createdAt: p.createdAt,
          paidAt: p.paidAt,
          payToken:
            open && (p.status === "pending" || p.status === "expired") ? order.payToken : null,
          documents: p.documents,
        };
      });
    // Older sample months exist only on the membership itself, without documents.
    const older = (await membershipStore.read())
      .filter((m) => m.email === me.email)
      .flatMap((m) =>
        m.payments
          .filter(
            (p) =>
              !saved.some(
                (s) => s.id === p.id || (s.reference === m.id && day(s.createdAt) === day(p.at)),
              ),
          )
          .map((p, i): MyPayment => ({
            id: `PAY-2026-${m.id.slice(-3)}${String(i + 1).padStart(3, "0")}`,
            type: "membership",
            reference: m.id,
            title: "Monthly membership",
            method: m.paymentMethod,
            status: p.status,
            amountCents: p.amountCents,
            refundedCents: 0,
            currency: "USD",
            createdAt: p.at,
            paidAt: p.status === "paid" ? p.at : null,
            payToken: null,
            documents: [],
          })),
      );

    const params = new URL(request.url).searchParams;
    const type = params.get("type");
    const payments = [...saved, ...older]
      .filter((p) => !["enrollment", "group", "membership"].includes(type ?? "") || p.type === type)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const { items, ...page } = pageOf(payments, params);
    return HttpResponse.json({ payments: items, ...page });
  }),
];
