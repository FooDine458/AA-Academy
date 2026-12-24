import type { Messages } from "next-intl";
import { GraduationCap, Info, Star, Mail } from "lucide-react";
import type { SVGProps } from "react";

import { features } from "@/lib/features";

type NavKey = keyof Messages["Nav"];

export type NavIcon = React.ComponentType<SVGProps<SVGSVGElement>>;

export type NavLink = { key: NavKey; href: string; icon?: NavIcon };
export type NavGroup = { key: NavKey; links: NavLink[]; activePrefixes: string[]; icon?: NavIcon };
export type NavEntry = NavLink | NavGroup;

// Main navigation from the prototype. News is hidden (D11); the certificate check comes with its flag.
export const mainNav: NavEntry[] = [
  {
    key: "training",
    icon: GraduationCap,
    activePrefixes: ["/courses", "/events"],
    links: [
      { key: "allCourses", href: "/courses" },
      { key: "shortCourses", href: "/courses?duration=short" },
      { key: "longCourses", href: "/courses?duration=long" },
      { key: "onlineLearning", href: "/courses?format=online_live" },
      { key: "events", href: "/events" },
    ],
  },
  {
    key: "about",
    icon: Info,
    activePrefixes: ["/about", "/trainers", ...(features.certificates ? ["/verify"] : [])],
    links: [
      { key: "whoWeAre", href: "/about" },
      { key: "whatWeDo", href: "/about/what-we-do" },
      { key: "trainers", href: "/trainers" },
      ...(features.certificates ? [{ key: "verify" as const, href: "/verify" }] : []),
    ],
  },
  { key: "membership", icon: Star, href: "/membership" },
  { key: "contact", icon: Mail, href: "/contact" },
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
