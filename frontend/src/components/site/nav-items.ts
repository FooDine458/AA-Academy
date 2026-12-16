import type { Messages } from "next-intl";

type NavKey = keyof Messages["Nav"];

export type NavLink = { key: NavKey; href: string };
export type NavGroup = { key: NavKey; links: NavLink[]; activePrefixes: string[] };
export type NavEntry = NavLink | NavGroup;

// Main navigation from the prototype. Resources (Certificates, News) is hidden in Phase 1 (D11).
export const mainNav: NavEntry[] = [
  {
    key: "training",
    activePrefixes: ["/courses", "/events"],
    links: [
      { key: "allCourses", href: "/courses" },
      { key: "shortCourses", href: "/courses?duration=short" },
      { key: "longCourses", href: "/courses?duration=long" },
      { key: "onlineLearning", href: "/courses?mode=online_live" },
      { key: "events", href: "/events" },
    ],
  },
  {
    key: "about",
    activePrefixes: ["/about", "/trainers"],
    links: [
      { key: "whoWeAre", href: "/about" },
      { key: "whatWeDo", href: "/about/what-we-do" },
      { key: "trainers", href: "/trainers" },
    ],
  },
  { key: "membership", href: "/membership" },
  { key: "contact", href: "/contact" },
];

export function isGroup(entry: NavEntry): entry is NavGroup {
  return "links" in entry;
}

export function isLink(entry: NavEntry): entry is NavLink {
  return !isGroup(entry);
}

// The group link for this page: exact path and query first (Short courses), else the bare path (All courses).
export function currentLink(links: NavLink[], pathname: string, search: string) {
  const here = search ? `${pathname}?${search}` : pathname;
  return links.find((l) => l.href === here) ?? links.find((l) => l.href === pathname);
}

export function isActive(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
