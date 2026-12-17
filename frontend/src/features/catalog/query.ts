import { z } from "zod";

import { getTrainer } from "../trainers/data";

import { courses, type Course } from "./data";

// Catalog state lives in the URL query string. Invalid values are ignored, never errors.
export const PAGE_SIZE = 9;
export const CATEGORIES = [
  "AI",
  "LAW",
  "TAX",
  "HR",
  "IT",
  "BUS",
] as const satisfies Course["category"][];
export const FORMATS = ["in_person", "hybrid", "online_live"] as const satisfies Course["mode"][];
export const LEVELS = [
  "preliminary",
  "intermediate",
  "advanced",
  "expert",
] as const satisfies Course["level"][];
export const DURATIONS = ["short", "long"] as const satisfies Course["durationKind"][];
export const LANGUAGES = ["km", "en", "km_en"] as const satisfies Course["language"][];
export const AUDIENCES = [
  "sme",
  "startup",
  "owner",
] as const satisfies Course["audience"][number][];
export const AVAILABILITY = ["open", "few", "waitlist", "certificate"] as const;
export const SORTS = ["start", "newest", "fee", "code"] as const;
export const VIEWS = ["grid", "list"] as const;

export type RawParams = Record<string, string | string[] | undefined>;
export type CatalogQuery = {
  q: string;
  category?: (typeof CATEGORIES)[number];
  format?: (typeof FORMATS)[number];
  level: (typeof LEVELS)[number][];
  duration: (typeof DURATIONS)[number][];
  from?: string; // YYYY-MM-DD
  to?: string;
  minFee?: number;
  maxFee?: number;
  trainer?: string;
  lang: (typeof LANGUAGES)[number][];
  audience: (typeof AUDIENCES)[number][];
  avail: (typeof AVAILABILITY)[number][];
  sort: (typeof SORTS)[number];
  view: (typeof VIEWS)[number];
  page: number;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const pick = <T extends string>(all: readonly T[], v: string | string[] | undefined) =>
  all.find((x) => x === first(v));
// Canonical order, no duplicates, unknown values dropped.
const picks = <T extends string>(all: readonly T[], v: string | string[] | undefined) =>
  all.filter((x) => ([] as string[]).concat(v ?? []).includes(x));

const dateSchema = z.iso.date();
const countSchema = z
  .string()
  .regex(/^\d{1,7}$/)
  .transform(Number);
const trainerSchema = z.string().regex(/^TRN-\d{4}-\d{5}$/);

export function parseCatalogQuery(p: RawParams): CatalogQuery {
  return {
    q: (first(p.q) ?? "").trim().slice(0, 100),
    category: pick(CATEGORIES, p.category),
    format: pick(FORMATS, p.format),
    level: picks(LEVELS, p.level),
    duration: picks(DURATIONS, p.duration),
    from: dateSchema.safeParse(first(p.from)).data,
    to: dateSchema.safeParse(first(p.to)).data,
    minFee: countSchema.safeParse(first(p.minFee)).data,
    maxFee: countSchema.safeParse(first(p.maxFee)).data,
    trainer: trainerSchema.safeParse(first(p.trainer)).data,
    lang: picks(LANGUAGES, p.lang),
    audience: picks(AUDIENCES, p.audience),
    avail: picks(AVAILABILITY, p.avail),
    sort: pick(SORTS, p.sort) ?? "start",
    view: pick(VIEWS, p.view) ?? "grid",
    page: Math.max(1, countSchema.safeParse(first(p.page)).data ?? 1),
  };
}

const trainerName = (c: Course) => (c.trainerId ? (getTrainer(c.trainerId)?.name ?? "") : "");

// `ignoreCategory` gives the department chip counts (every filter except the department).
export function filterCourses(q: CatalogQuery, ignoreCategory = false, list: Course[] = courses) {
  const needle = q.q.toLowerCase();
  const statuses = q.avail.filter((a) => a !== "certificate");
  return list.filter((c) => {
    // Dates compare on the Cambodia calendar day: the data carries a +07:00 offset.
    const day = c.startsAt.slice(0, 10);
    if (needle && ![c.title, c.code, trainerName(c)].join(" ").toLowerCase().includes(needle))
      return false;
    if (!ignoreCategory && q.category && c.category !== q.category) return false;
    if (q.format && c.mode !== q.format) return false;
    if (q.level.length && !q.level.includes(c.level)) return false;
    if (q.duration.length && !q.duration.includes(c.durationKind)) return false;
    if (q.from && day < q.from) return false;
    if (q.to && day > q.to) return false;
    if (q.minFee !== undefined && c.fee < q.minFee) return false;
    if (q.maxFee !== undefined && c.fee > q.maxFee) return false;
    if (q.trainer && c.trainerId !== q.trainer) return false;
    if (q.lang.length && !q.lang.includes(c.language)) return false;
    if (q.audience.length && !c.audience.some((a) => q.audience.includes(a))) return false;
    // Closed courses take the waitlist, so "Waitlist" matches both.
    const open = statuses.some((s) =>
      s === "waitlist" ? c.status === "waitlist" || c.status === "closed" : c.status === s,
    );
    if (statuses.length && !open) return false;
    if (q.avail.includes("certificate") && !c.certificate) return false;
    return true;
  });
}

export function sortCourses(list: Course[], sort: CatalogQuery["sort"]) {
  const by = {
    start: (a: Course, b: Course) => a.startsAt.localeCompare(b.startsAt),
    newest: (a: Course, b: Course) => b.createdAt.localeCompare(a.createdAt),
    fee: (a: Course, b: Course) => a.fee - b.fee,
    code: (a: Course, b: Course) => a.code.localeCompare(b.code),
  }[sort];
  return [...list].sort((a, b) => by(a, b) || a.code.localeCompare(b.code));
}

// An out-of-range page is clamped to the last page.
export function paginate<T>(list: T[], page: number) {
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    items: list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    totalPages,
    total: list.length,
  };
}

// Only non-default values are written, so /courses stays clean.
export function toParams(q: CatalogQuery) {
  const sp = new URLSearchParams();
  const set = (k: string, v: string | number | undefined) =>
    v !== undefined && v !== "" && sp.set(k, String(v));
  set("q", q.q);
  set("category", q.category);
  set("format", q.format);
  for (const k of ["level", "duration", "lang", "audience", "avail"] as const)
    q[k].forEach((v) => sp.append(k, v));
  set("from", q.from);
  set("to", q.to);
  set("minFee", q.minFee);
  set("maxFee", q.maxFee);
  set("trainer", q.trainer);
  if (q.sort !== "start") set("sort", q.sort);
  if (q.view !== "grid") set("view", q.view);
  if (q.page > 1) set("page", q.page);
  return sp;
}

// Link target that keeps the other params. Changing anything but the page goes back to page 1.
export function catalogHref(q: CatalogQuery, patch: Partial<CatalogQuery> = {}) {
  const s = toParams({ ...q, page: 1, ...patch }).toString();
  return s ? `/courses?${s}` : "/courses";
}

// Hidden inputs for a GET form that must keep the params it does not edit.
export function hiddenEntries(q: CatalogQuery, omit: string[]) {
  return [...toParams({ ...q, page: 1 }).entries()].filter(([k]) => !omit.includes(k));
}
