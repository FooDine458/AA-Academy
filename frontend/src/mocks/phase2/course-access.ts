import { http, HttpResponse, type RequestHandler } from "msw";

import type { CourseAccess } from "@/features/admin/course-access/api";
import { reasonSchema } from "@/features/admin/course-access/schema";
import { catalog } from "@/features/learning/data";

import { accessChanges, accessId } from "./access-changes";
import { settleAndClose } from "./checkout";
import { inReview, isAttemptOf, oneAtATime, ordersStore, paymentsStore } from "./checkout-store";
import { boughtBy, extend, passAfter } from "./learning-orders";
import { fieldErrors, pageOf, problem, recordAudit, requirePermission } from "./store";

const DAY_MS = 86_400_000;
const PASS_TITLE = "Learning pass";

/** A row before the Administrator's changes and the status are worked out. */
type Row = Pick<
  CourseAccess,
  "id" | "studentId" | "studentName" | "courseCode" | "title" | "until" | "paidBy"
> & {
  open: boolean;
  waiting: boolean;
  /** The payment it rests on. Null for a seed row, and after a refund. */
  paymentId: string | null;
  /** The money went back, so only a new purchase opens it. */
  refunded?: boolean;
};

const course = (code: string) => catalog.find((c) => c.code === code)!;

// shortcut: these rows belong to no student account, so changing one changes no student page.
/** The rows of the design. `days` is from today, so they never go stale; null has no end. */
function seedRows(): Row[] {
  const rows: [string, string, string | null, number | null, CourseAccess["paidBy"], boolean?][] = [
    ["Ly Kimheng", "00041", "AI2601-201", 81, "khqr"],
    ["Ly Kimheng", "00041", null, 20, "khqr"],
    ["Phan Sreyneang", "00057", "TAX2601-101", null, "bank_transfer", true],
    ["Heng Visal", "00033", null, 4, "khqr"],
    ["Nou Chanthy", "00026", "LAW2601-201", 128, "bank_transfer"],
    ["Mao Rachana", "00019", null, -7, "khqr"],
    ["Tep Borey", "00062", "AI2601-201", 166, "khqr"],
    // A grant by the Academy, without an end.
    ["Nou Chanthy", "00026", "AI2601-201", null, null],
  ];
  return rows.map(([studentName, number, courseCode, days, paidBy, waiting = false], i) => ({
    id: `access-${i + 1}`,
    studentId: `STU-2026-${number}`,
    studentName,
    courseCode,
    title: courseCode ? course(courseCode).title : PASS_TITLE,
    until: days === null ? null : new Date(Date.now() + days * DAY_MS).toISOString(),
    paidBy,
    open: !waiting && (days === null || days > 0),
    waiting,
    paymentId: null,
  }));
}

/** One row for each student and course (or pass) bought through the mock checkout. */
async function boughtRows(): Promise<Row[]> {
  const [orders, payments] = await Promise.all([ordersStore.read(), paymentsStore.read()]);
  const byId = Map.groupBy(
    orders.filter((o) => o.type === "online_course" || o.type === "learning_pass"),
    (o) => accessId(o.payer.email, o.courseCode),
  );
  const rows = await Promise.all(
    [...byId].map(async ([id, mine]): Promise<Row | null> => {
      const { courseCode, payer, title } = mine[0]!;
      const attempts = mine.flatMap((o) => payments.filter(isAttemptOf(o)));
      const paid = attempts
        .filter((p) => p.paidAt)
        .sort((a, b) => Date.parse(a.paidAt!) - Date.parse(b.paidAt!));
      const checking = attempts.find(inReview);
      if (!paid.length && !checking && !mine.some((o) => o.freeAt)) return null;

      const bought = await boughtBy(payer.email, (code) => course(code).accessPeriod);
      const mineBought = bought.courses.find((c) => c.code === courseCode);
      // shortcut: a pass of the sample data (gracepass@) counts here from its first payment only.
      const pass = courseCode ? null : passAfter(null, bought.pass);
      const until = (courseCode ? mineBought?.expiresAt : pass?.end) ?? null;
      const open = courseCode ? until !== null && !mineBought?.lost : Boolean(pass?.open);
      return {
        id,
        studentId: payer.studentId ?? "",
        studentName: payer.name,
        courseCode,
        title: courseCode ? title : PASS_TITLE,
        until,
        paidBy: mine.some((o) => o.freeAt && o.payToken === mineBought?.paymentId)
          ? null
          : (paid.at(-1) ?? checking)!.method,
        open,
        waiting: Boolean(checking),
        paymentId: (courseCode ? mineBought?.paymentId : bought.pass.months.at(-1)?.id) ?? null,
        refunded: paid.length > 0 && until === null,
      };
    }),
  );
  return rows.filter((r) => r !== null);
}

async function accessRows() {
  const changes = await accessChanges.read();
  return [...(await boughtRows()), ...seedRows()].map(
    ({ open, waiting, refunded, paymentId, ...row }) => {
      const change = changes[row.id];
      let { until } = row;
      // `boughtBy` already counted the extensions of bought access.
      if (!paymentId && !refunded && change?.extensions.length && until) {
        until = change.extensions.reduce(extend, until);
        open = Date.parse(until) > Date.now();
      }
      const status = change?.removedAt
        ? "removed"
        : open
          ? "active"
          : waiting
            ? "waiting"
            : "ended";
      const access: CourseAccess = {
        ...row,
        kind: row.courseCode ? "course" : "pass",
        status,
        until: change?.removedAt ?? (status === "waiting" ? null : until),
        canExtend: (status === "ended" && !refunded) || (status === "active" && until !== null),
        canRemove: status === "active",
      };
      return { access, paymentId };
    },
  );
}
const accessList = async () => (await accessRows()).map((r) => r.access);

/** Money that already arrived is recorded; after that the pay link takes no more. */
async function closeOrders(id: string) {
  for (const o of await ordersStore.read())
    if (
      (o.type === "online_course" || o.type === "learning_pass") &&
      accessId(o.payer.email, o.courseCode) === id
    )
      await settleAndClose(o.payToken);
}

const change = (action: "extend" | "remove") =>
  http.post<{ id: string }>(
    `/api/admin/course-access/:id/${action}`,
    async ({ cookies, params, request }) => {
      const me = await requirePermission(cookies, "access.manage");
      if (me instanceof Response) return me;
      const parsed = reasonSchema.safeParse(await request.json().catch(() => ({})));
      if (!parsed.success) {
        const { message } = parsed.error.issues[0]!;
        return fieldErrors({
          reason: message === "reasonTooLong" ? message : "reasonRequired",
        });
      }
      return oneAtATime(async () => {
        const id = String(params.id);
        const found = (await accessRows()).find((r) => r.access.id === id);
        if (!found) return problem(404, "access_not_found");
        const { access, paymentId } = found;
        if (!(action === "extend" ? access.canExtend : access.canRemove))
          return problem(409, "invalid_status");

        if (action === "remove") await closeOrders(id);
        const now = new Date().toISOString();
        const changes = await accessChanges.read();
        const extensions = changes[id]?.extensions ?? [];
        await accessChanges.write({
          ...changes,
          [id]:
            action === "remove"
              ? { removedAt: now, extensions }
              : { removedAt: null, extensions: [...extensions, { at: now, paymentId }] },
        });
        const next = (await accessList()).find((a) => a.id === id)!;
        await recordAudit(me, {
          action: action === "extend" ? "access.extended" : "access.removed",
          objectType: "course_access",
          objectId: id,
          changes: [
            action === "extend"
              ? { field: "until", from: access.until, to: next.until }
              : { field: "status", from: access.status, to: "removed" },
          ],
          reason: parsed.data.reason,
        });
        return HttpResponse.json({ access: next });
      });
    },
  );

export const courseAccessHandlers: RequestHandler[] = [
  http.get("/api/admin/course-access", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "access.manage");
    if (me instanceof Response) return me;
    const { items, ...page } = pageOf(await accessList(), new URL(request.url).searchParams);
    return HttpResponse.json({ access: items, ...page });
  }),
  change("extend"),
  change("remove"),
];
