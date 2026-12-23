import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { filterCourses, paginate, parseCatalogQuery, sortCourses } from "@/features/catalog/query";
import type { CoursePrice } from "@/lib/api/phase2";
import { features } from "@/lib/features";

import { hasActiveSession, sessionEmail } from "../session";
import { loadBatches } from "./batches-store";
import { isMember } from "./memberships";
import { pricedCourses, promotionsStore } from "./promotions";
import { percentOf, priceQuote } from "./promotions-pricing";
import { publicBatches, publicSeatFields } from "./public-seats";
import { problem } from "./store";
import { readSettings } from "./system";

/** One seat today. The course pages and the checkout both use this, so they show the same price. */
export async function seatQuote(code: string, asMember: boolean, at: string) {
  const [settings, promotions] = await Promise.all([readSettings(), promotionsStore.read()]);
  const quote = priceQuote({
    course: pricedCourses.find((c) => c.code === code)!,
    attendeeCount: 1,
    asMember,
    memberPercent: settings.memberPercent,
    at,
    promotions: promotions.filter((p) => !p.deletedAt),
    catalog: pricedCourses,
  });
  if (quote === "quote_required") throw new Error("one seat always has a price");
  return { quote, promotions, memberPercent: settings.memberPercent };
}

async function coursePrice(code: string, asMember: boolean): Promise<CoursePrice> {
  const at = new Date().toISOString();
  const { quote, promotions, memberPercent } = await seatQuote(code, false, at);
  const priceCents = quote.subtotalCents;
  const eligible = pricedCourses.find((c) => c.code === code)!.memberDiscountEligible ?? true;
  // shortcut: Buy 1 Get 1 has no price of its own and is left out until P2.4-08 shows its badge.
  const applied = quote.discounts.find((d) => d.applied);
  const promotion = promotions.find((p) => p.id === applied?.promotionId);
  return {
    code,
    priceCents,
    memberPriceCents:
      eligible && memberPercent > 0 ? priceCents - percentOf(priceCents, memberPercent) : null,
    yourPriceCents: asMember
      ? (await seatQuote(code, true, at)).quote.totalCents
      : quote.totalCents,
    promotion: promotion
      ? {
          type: promotion.type,
          name: promotion.name,
          percentOff: promotion.percentOff,
          endsAt: promotion.endsAt,
          priceCents: quote.totalCents,
        }
      : null,
  };
}

const member = async (cookies: Record<string, string>) =>
  (await hasActiveSession(cookies)) && (await isMember(sessionEmail(cookies)));

/** Adds the live batch fields. Unpublished and unknown courses keep what the page was built with. */
async function withSeats(prices: CoursePrice[], batches: boolean) {
  if (!features.trainerPortal) return prices;
  const ctx = await loadBatches();
  return prices.map((price) => {
    const course = ctx.courses.find((c) => c.code === price.code);
    if (!course) return price;
    return {
      ...price,
      ...publicSeatFields(ctx, course),
      ...(batches ? { batches: publicBatches(ctx, course) } : {}),
    };
  });
}

// Only the price and seat fields of `CourseItem`: the pages still read the rest from features/catalog (T3.8).
export const coursePricesHandlers: RequestHandler[] = [
  http.get("/api/courses", async ({ request, cookies }) => {
    await delay(250);
    const params = new URL(request.url).searchParams;
    const query = parseCatalogQuery(
      Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)])),
    );
    const { items, total, page, totalPages } = paginate(
      sortCourses(filterCourses(query), query.sort),
      query.page,
    );
    const asMember = await member(cookies);
    const courses = await Promise.all(items.map((c) => coursePrice(c.code, asMember)));
    return HttpResponse.json({
      courses: await withSeats(courses, false),
      total,
      page,
      totalPages,
    });
  }),
  http.get<{ code: string }>("/api/courses/:code", async ({ params, cookies }) => {
    await delay(250);
    if (!pricedCourses.some((c) => c.code === params.code)) return problem(404, "course_not_found");
    const [course] = await withSeats([await coursePrice(params.code, await member(cookies))], true);
    return HttpResponse.json({ course });
  }),
];
