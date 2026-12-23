import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { courses } from "@/features/catalog/data";
import {
  GROUP_STATUSES,
  type AdminGroupRegistration,
  type Attendee,
  type GroupStatus,
} from "@/features/admin/groups/api";
import { rejectSchema } from "@/features/admin/groups/schema";
import type { Quote } from "@/lib/api/phase2";

import { seedAdminRegistrations } from "../admin-registrations";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";

export type StoredGroup = AdminGroupRegistration & {
  attendees: (Attendee & { reference: string | null })[];
  quote: Quote | null;
  paymentId: string | null;
};

type Contact = [name: string, slug: string, phone: string];
const people: Record<string, Contact> = {
  malis: ["SOK Malis", "student", "012-000-042"],
  sopheak: ["CHAN Sopheak", "sopheak.chan", "012-000-107"],
  rotha: ["PICH Rotha", "rotha.pich", "012-000-111"],
  sreypov: ["MAO Sreypov", "sreypov.mao", "012-000-115"],
  vuthy: ["TEP Vuthy", "vuthy.tep", "012-000-123"],
  chanthou: ["OUK Chanthou", "chanthou.ouk", "012-000-131"],
  dalin: ["KIM Dalin", "dalin.kim", "012-000-140"],
  visal: ["HENG Visal", "visal.heng", "012-000-141"],
};

function seed(
  number: number,
  status: GroupStatus,
  courseCode: string,
  organizer: keyof typeof people,
  attendeeKeys: (keyof typeof people)[],
  extra: Partial<StoredGroup> & { percentOff?: number } = {},
): StoredGroup {
  const course = courses.find((c) => c.code === courseCode)!;
  const contact = (key: keyof typeof people) => {
    const [name, slug, phone] = people[key];
    return { name, email: `${slug}@example.com`, phone, organization: "Example Co., Ltd" };
  };
  const count = extra.attendeeCount ?? attendeeKeys.length;
  const percentOff = extra.percentOff ?? 0;
  const subtotal = course.fee * 100 * count;
  const discount = Math.round((subtotal * percentOff) / 100);
  const quote: Quote | null =
    status === "quote_requested"
      ? null
      : {
          kind: "group",
          currency: "USD",
          lines: [
            {
              courseCode,
              title: course.title,
              quantity: count,
              unitPriceCents: course.fee * 100,
              discountCents: discount,
              totalCents: subtotal - discount,
            },
          ],
          subtotalCents: subtotal,
          discountCents: discount,
          totalCents: subtotal - discount,
          isMember: false,
          discounts: percentOff
            ? [
                {
                  source: "group",
                  promotionId: null,
                  name: "Group discount",
                  percentOff,
                  amountCents: discount,
                  applied: true,
                  reason: null,
                },
              ]
            : [],
          freeCourses: [],
        };
  const enrolled = status === "awaiting_payment" || status === "paid";
  const decided = enrolled || status === "rejected" || status === "expired";
  const day = String(21 - number).padStart(2, "0");
  return {
    id: `GRP-2026-${String(number).padStart(6, "0")}`,
    status,
    courseCode,
    courseTitle: course.title,
    startsAt: course.startsAt,
    organizer: contact(organizer),
    attendeeCount: count,
    totalCents: quote?.totalCents ?? null,
    createdAt: `2026-12-${day}T09:00:00+07:00`,
    // An unpaid seed gets its approval time on read, so its hold is still running.
    decidedAt: decided && status !== "awaiting_payment" ? `2026-12-${day}T15:00:00+07:00` : null,
    decidedBy: decided ? { id: "usr-admin", name: "Administrator" } : null,
    reason: null,
    attendees: attendeeKeys.map((key, i) => ({
      ...contact(key),
      position: "Officer",
      reference: enrolled || status === "expired" ? `ENR-2026-${number}${i}`.padEnd(15, "0") : null,
    })),
    quote,
    paymentId: status === "paid" ? "PAY-2026-000901" : null,
    ...(extra.reason ? { reason: extra.reason } : {}),
  };
}

export const seedGroups: StoredGroup[] = [
  seed(1, "pending_approval", "TAX2701-101", "dalin", ["dalin", "visal", "rotha"], {
    percentOff: 5,
  }),
  // vuthy already has a seat in this batch, LAW2702-301 is full and AI2601-101 is closed.
  seed(2, "pending_approval", "TAX2702-201", "sreypov", ["vuthy", "dalin"], { percentOff: 5 }),
  seed(3, "pending_approval", "LAW2702-301", "visal", ["visal", "dalin"], { percentOff: 5 }),
  seed(4, "pending_approval", "AI2601-101", "rotha", ["sreypov", "visal"], { percentOff: 5 }),
  seed(5, "quote_requested", "BUS2701-101", "malis", [], { attendeeCount: 24 }),
  seed(6, "awaiting_payment", "HR2701-101", "chanthou", ["chanthou", "dalin"], { percentOff: 5 }),
  seed(7, "paid", "IT2701-101", "sopheak", ["sopheak", "visal"], { percentOff: 5 }),
  seed(8, "rejected", "IT2702-201", "vuthy", ["vuthy", "dalin"], {
    percentOff: 5,
    reason: "The organizer asked to move to a later batch.",
  }),
  seed(9, "expired", "TAX2703-101", "rotha", ["rotha", "visal"], { percentOff: 5 }),
];

export const groupStore = mockStore<StoredGroup[]>("group-registrations", seedGroups);

// shortcut: ignores transferHoldHours from Settings; store the hold end at approval to follow it.
const HOLD_MS = 48 * 60 * 60 * 1000;

async function readGroups() {
  const all = await groupStore.read();
  for (const group of all) {
    if (group.status !== "awaiting_payment") continue;
    group.decidedAt ??= new Date().toISOString();
    if (Date.now() - Date.parse(group.decidedAt) > HOLD_MS) group.status = "expired";
  }
  return all;
}

const holdsSeats = (g: StoredGroup) => g.status === "awaiting_payment" || g.status === "paid";

function seatsLeft(courseCode: string, all: StoredGroup[]) {
  const free = courses.find((c) => c.code === courseCode)?.seatsLeft ?? 100;
  const held = all
    .filter((g) => g.courseCode === courseCode && holdsSeats(g))
    .reduce((sum, g) => sum + g.attendeeCount, 0);
  return Math.max(0, free - held);
}

// shortcut: sees the seeded registrations and mock groups, not edits made on the Phase 1 screens.
function isEnrolled(email: string, group: StoredGroup, all: StoredGroup[]) {
  return (
    seedAdminRegistrations.some(
      (r) => r.courseCode === group.courseCode && r.email === email && r.status !== "cancelled",
    ) ||
    all.some(
      (g) =>
        g.id !== group.id &&
        g.courseCode === group.courseCode &&
        holdsSeats(g) &&
        g.attendees.some((a) => a.email === email),
    )
  );
}

function summary(group: StoredGroup): AdminGroupRegistration {
  const copy: Partial<StoredGroup> = { ...group };
  delete copy.attendees;
  delete copy.quote;
  delete copy.paymentId;
  return copy as AdminGroupRegistration;
}

const BASE = "/api/admin/group-registrations";
const notFound = () => problem(404, "group_not_found");
const invalidStatus = () => problem(409, "invalid_status");

export const groupsHandlers: RequestHandler[] = [
  http.get(BASE, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "groups.approve");
    if (me instanceof Response) return me;
    await delay(300);
    const params = new URL(request.url).searchParams;
    const statuses = params
      .getAll("status")
      .filter((s) => (GROUP_STATUSES as readonly string[]).includes(s));
    const course = params.get("course");
    const inCourse = (await readGroups()).filter((g) => !course || g.courseCode === course);
    const rows = inCourse
      .filter((g) => !statuses.length || statuses.includes(g.status))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const { items, ...paging } = pageOf(rows, params);
    return HttpResponse.json({
      groupRegistrations: items.map(summary),
      ...paging,
      statusCounts: Object.fromEntries(
        GROUP_STATUSES.map((s) => [s, inCourse.filter((g) => g.status === s).length]),
      ),
    });
  }),
  http.get(`${BASE}/:id`, async ({ params, cookies }) => {
    const me = await requirePermission(cookies, "groups.approve");
    if (me instanceof Response) return me;
    await delay(300);
    const all = await readGroups();
    const group = all.find((g) => g.id === params.id);
    if (!group) return notFound();
    return HttpResponse.json({
      groupRegistration: summary(group),
      attendees: group.attendees.map((a) => ({
        ...a,
        alreadyEnrolled: isEnrolled(a.email, group, all),
      })),
      quote: group.quote,
      seatsLeft: seatsLeft(group.courseCode, all),
      paymentId: group.paymentId,
    });
  }),
  http.post(`${BASE}/:id/approve`, async ({ params, cookies }) => {
    const me = await requirePermission(cookies, "groups.approve");
    if (me instanceof Response) return me;
    const all = await readGroups();
    const group = all.find((g) => g.id === params.id);
    if (!group) return notFound();
    if (group.status !== "pending_approval") return invalidStatus();
    const course = courses.find((c) => c.code === group.courseCode)!;
    if (Date.parse(course.deadline) < new Date().getTime()) {
      return problem(409, "registration_closed");
    }
    const emails = group.attendees
      .map((a) => a.email)
      .filter((email) => isEnrolled(email, group, all));
    if (emails.length) return problem(409, "already_enrolled", { emails });
    const left = seatsLeft(group.courseCode, all);
    if (left < group.attendeeCount) return problem(409, "course_full", { seatsLeft: left });

    const from = group.status;
    group.status = group.totalCents === 0 ? "paid" : "awaiting_payment";
    group.decidedAt = new Date().toISOString();
    group.decidedBy = person(me);
    let next = all.flatMap((g) => g.attendees).filter((a) => a.reference).length;
    for (const attendee of group.attendees) {
      attendee.reference = `ENR-2026-${String(900000 + ++next)}`;
    }
    await groupStore.write(all);
    await recordAudit(me, {
      action: "group_registration.approved",
      objectType: "group_registration",
      objectId: group.id,
      changes: [{ field: "status", from, to: group.status }],
    });
    return HttpResponse.json({ groupRegistration: summary(group) });
  }),
  http.post(`${BASE}/:id/reject`, async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "groups.approve");
    if (me instanceof Response) return me;
    const all = await readGroups();
    const group = all.find((g) => g.id === params.id);
    if (!group) return notFound();
    if (group.status !== "pending_approval" && group.status !== "quote_requested") {
      return invalidStatus();
    }
    const parsed = rejectSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const tooLong = parsed.error.issues[0]?.message === "reasonTooLong";
      return fieldErrors({ reason: tooLong ? "reasonTooLong" : "reasonRequired" });
    }
    const from = group.status;
    group.status = "rejected";
    group.decidedAt = new Date().toISOString();
    group.decidedBy = person(me);
    group.reason = parsed.data.reason;
    await groupStore.write(all);
    await recordAudit(me, {
      action: "group_registration.rejected",
      objectType: "group_registration",
      objectId: group.id,
      changes: [{ field: "status", from, to: group.status }],
      reason: group.reason,
    });
    return HttpResponse.json({ groupRegistration: summary(group) });
  }),
];
