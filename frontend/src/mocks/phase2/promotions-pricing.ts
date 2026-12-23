import type { Promotion, PromotionState } from "@/features/admin/promotions/api";
import type { Quote, QuoteDiscount } from "@/lib/api/phase2";

// Mock of the server's one pricing function. Integer US cents throughout.
/** The one rounding rule: half up to the cent. */
export const percentOf = (cents: number, percent: number) =>
  Math.floor((cents * percent + 50) / 100);

export type PricedCourse = {
  code: string;
  title: string;
  category: Promotion["categories"][number];
  startsAt: string;
  priceCents: number;
  memberDiscountEligible?: boolean;
};

export type PriceablePromotion = Omit<Promotion, "state">;

export function promotionState(p: PriceablePromotion, now: Date): PromotionState {
  if (!p.enabled) return "disabled";
  if (now.getTime() < Date.parse(p.startsAt)) return "scheduled";
  return now.getTime() > Date.parse(p.endsAt) ? "ended" : "running";
}

const covers = (p: PriceablePromotion, course: PricedCourse) =>
  p.courseCodes.includes(course.code) || p.categories.includes(course.category);

// shortcut: discountStacking is off (D17 default); read the setting here if it is ever turned on.
export function priceQuote({
  course,
  attendeeCount,
  freeCourseCode,
  asMember,
  memberPercent = 10,
  at,
  promotions,
  catalog,
}: {
  course: PricedCourse;
  attendeeCount: number;
  freeCourseCode?: string;
  asMember: boolean;
  memberPercent?: number;
  at: string;
  promotions: PriceablePromotion[];
  catalog: PricedCourse[];
}): Quote | "quote_required" {
  if (attendeeCount >= 20) return "quote_required";
  const subtotal = course.priceCents * attendeeCount;

  const memberEligible = course.memberDiscountEligible ?? true;
  const memberOk = asMember && memberEligible;
  // The benefit covers the member's own seat only.
  const discounts: QuoteDiscount[] = [
    {
      source: "member",
      promotionId: null,
      name: "Member benefit",
      percentOff: memberPercent,
      amountCents: memberOk ? percentOf(course.priceCents, memberPercent) : 0,
      applied: false,
      reason: !asMember ? "not_member" : memberEligible ? null : "course_not_eligible",
    },
  ];

  const free = new Map<string, PricedCourse>();
  for (const p of promotions) {
    if (!p.enabled || !covers(p, course)) continue;
    let percentOff = p.percentOff;
    let amountCents = 0;
    let reason: QuoteDiscount["reason"] = null;
    const time = Date.parse(at);
    if (time < Date.parse(p.startsAt) || time > Date.parse(p.endsAt)) reason = "outside_period";
    else if (p.maxUses !== null && p.usedCount >= p.maxUses) reason = "limit_reached";
    else if (p.type === "buy_one_get_one") {
      const pickable = catalog.filter(
        (c) =>
          c.code !== course.code &&
          p.freeCourseCodes.includes(c.code) &&
          c.priceCents <= course.priceCents,
      );
      pickable.forEach((c) => free.set(c.code, c));
      const chosen = pickable.find((c) => c.code === freeCourseCode);
      if (!freeCourseCode) reason = "free_course_not_chosen";
      else if (!chosen) reason = "free_course_not_eligible";
      else amountCents = chosen.priceCents * attendeeCount;
    } else {
      if (p.type === "group") {
        const tier = p.tiers?.find(
          (t) => attendeeCount >= t.minAttendees && attendeeCount <= t.maxAttendees,
        );
        percentOff = tier?.percentOff ?? null;
        if (!tier) reason = "too_few_attendees";
      }
      if (!reason) amountCents = percentOf(subtotal, percentOff ?? 0);
    }
    discounts.push({
      source: p.type,
      promotionId: p.id,
      name: p.name,
      percentOff,
      amountCents,
      applied: false,
      reason,
    });
  }

  // Highest only. On a tie the earlier one wins, so the member benefit never uses up a promotion.
  let best: QuoteDiscount | undefined;
  for (const d of discounts) if (!d.reason && d.amountCents > (best?.amountCents ?? 0)) best = d;
  for (const d of discounts) {
    if (d === best) d.applied = true;
    else d.reason ??= "lower_than_applied";
  }

  const isFree = best?.source === "buy_one_get_one";
  const off = isFree ? 0 : (best?.amountCents ?? 0);
  const lines: Quote["lines"] = [
    {
      courseCode: course.code,
      title: course.title,
      quantity: attendeeCount,
      unitPriceCents: course.priceCents,
      discountCents: off,
      totalCents: subtotal - off,
    },
  ];
  const gift = isFree ? free.get(freeCourseCode!) : undefined;
  if (gift) {
    lines.push({
      courseCode: gift.code,
      title: gift.title,
      quantity: attendeeCount,
      unitPriceCents: gift.priceCents,
      discountCents: gift.priceCents * attendeeCount,
      totalCents: 0,
    });
  }
  const sum = (key: "discountCents" | "totalCents") => lines.reduce((a, l) => a + l[key], 0);

  return {
    kind: attendeeCount > 1 ? "group" : "enrollment",
    currency: "USD",
    lines,
    subtotalCents: sum("totalCents") + sum("discountCents"),
    discountCents: sum("discountCents"),
    totalCents: sum("totalCents"),
    isMember: asMember,
    discounts,
    freeCourses: [...free.values()].map((c) => ({
      code: c.code,
      title: c.title,
      startsAt: c.startsAt,
      priceCents: c.priceCents,
    })),
  };
}
