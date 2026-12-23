"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getCourseUpdates } from "@/lib/api/client";
import { formatCents, type BatchStatus, type CourseUpdate } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import type { Course } from "../data";

type Updates = Partial<Record<string, CourseUpdate>>;
const UpdatesContext = createContext<Updates>({});

// Batches first, so a course's own answer wins over its entry in another course's list.
const byCode = (courses: CourseUpdate[]) =>
  Object.fromEntries(
    [...courses.flatMap((c) => c.batches ?? []), ...courses].map((c) => [c.code, c]),
  ) as Updates;

async function load(path: string, allPages: boolean) {
  const first = await getCourseUpdates(path);
  const rest = await Promise.all(
    Array.from({ length: allPages ? first.totalPages - 1 : 0 }, (_, i) =>
      getCourseUpdates(`${path}?page=${i + 2}`),
    ),
  );
  return [first, ...rest].flatMap((page) => page.courses);
}

/**
 * Loads this visitor's prices and the live seats for everything inside.
 * `path` is GET /courses or /courses/:code; `allPages` reads the whole unfiltered catalog.
 */
export function CoursePrices({
  path,
  allPages = false,
  children,
}: {
  path: string | null;
  allPages?: boolean;
  children: ReactNode;
}) {
  const { status } = useSession();
  const [updates, setUpdates] = useState<Updates>({});

  useEffect(() => {
    const wanted = features.membership || features.trainerPortal;
    // Wait for the session: it renews an expired sign-in, and without it a member looks like a guest.
    if (!wanted || !path || status === "loading") return;
    let active = true;
    load(path, allPages).then(
      (list) => active && setUpdates((old) => ({ ...old, ...byCode(list) })),
      () => undefined, // What the page was built with stays; the API checks again at checkout.
    );
    return () => {
      active = false;
    };
  }, [path, allPages, status]);

  return <UpdatesContext value={updates}>{children}</UpdatesContext>;
}

export const useCourseUpdates = () => useContext(UpdatesContext);

export type LiveCourse = Course & {
  batchStatus?: BatchStatus;
  /** Filled up since the page was built: no waitlist was offered for this batch. */
  full?: boolean;
};

/** The course with the seats and state the API gives now. Safe to apply twice. */
export function withLive<T extends Pick<LiveCourse, "code" | "status" | "batchStatus" | "full">>(
  course: T,
  updates: Updates,
): T {
  const now = updates[course.code];
  if (!features.trainerPortal || course.batchStatus || !now?.batchStatus) return course;
  const { status, seatsLeft, deadline, batchStatus } = now;
  const full = batchStatus === "full" && course.status !== "waitlist";
  return { ...course, status, seatsLeft, deadline, batchStatus, full };
}

export function useLiveCourse<T extends Parameters<typeof withLive>[0]>(course: T): T {
  return withLive(course, useCourseUpdates());
}

// P2.2-09: the price the API gives this visitor, with the normal one crossed out when it is lower.
export function CoursePrice({
  course,
  className,
}: {
  course: { code: string; fee: number };
  className: string;
}) {
  const t = useTranslations("Catalog.price");
  const price = useCourseUpdates()[course.code];
  // Seats alone can bring an entry here, and member prices have their own flag.
  if (!features.membership || price?.priceCents === undefined)
    return <strong className={className}>${course.fee}</strong>;

  const { priceCents, memberPriceCents = null, yourPriceCents = priceCents, promotion } = price;
  if (yourPriceCents < priceCents) {
    return (
      <span className="block">
        <strong className={className}>{formatCents(yourPriceCents)}</strong>{" "}
        <s className="text-sm text-muted-foreground">
          <span className="sr-only">{t("normal")} </span>
          {formatCents(priceCents)}
        </s>
        <span className="block text-xs font-semibold text-status-open">
          {promotion?.priceCents === yourPriceCents ? promotion.name : t("member")}
        </span>
      </span>
    );
  }
  return (
    <span className="block">
      <strong className={className}>${course.fee}</strong>
      {memberPriceCents !== null && memberPriceCents < priceCents ? (
        <span className="block text-xs text-muted-foreground">
          {t("memberHint", { price: formatCents(memberPriceCents) })}
        </span>
      ) : null}
    </span>
  );
}
