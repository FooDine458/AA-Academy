// Fake prototype data for the member home design (T2.9b).
// shortcut: display strings, not computed; real prices and enrollments come from the API in Phase 2.
export type Category = "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";

export const member = {
  firstName: "Malis",
  initials: "SM",
  fullName: "SOK Malis",
  id: "STU-2026-00003",
  renews: "15 Jan 2027",
} as const;

export const memberFeatured = {
  code: "AI2604-101",
  title: "Practical AI for Everyday Work - Cohort 3",
  member: "$36.00",
  full: "$40.00",
} as const;

export const enrollments = [
  {
    category: "HR",
    code: "HR2701-101",
    title: "People & Culture Foundations",
    date: "Sat 16 Jan 2027",
    time: "9:00 AM – 4:30 PM",
    venue: "Ann & Associates Academy",
    trainer: "Ms. LIM Sopheap",
    status: "confirmed",
    ref: "ENR-2026-000123",
    paid: "$54.00",
  },
  {
    category: "LAW",
    code: "LAW2703-101",
    title: "Live webinar: Contract Basics for SMEs",
    date: "Wed 27 Jan 2027",
    time: "12:00 – 1:00 PM",
    venue: "Zoom",
    trainer: "Mr. CHAN Rithy",
    status: "pending",
    ref: "ENR-2026-000131",
    paid: "$18.00",
  },
] as const;

export const memberPriced = [
  {
    category: "TAX",
    code: "TAX2701-101",
    title: "Tax Compliance Fundamentals for SMEs",
    date: "Sat 23 Jan 2027",
    trainer: "Trainer to be confirmed",
    full: "$50.00",
    member: "$45.00",
  },
  {
    category: "IT",
    code: "IT2701-101",
    title: "Cybersecurity Basics for Every Employee",
    date: "Sat 20 Feb 2027",
    trainer: "Mr. SOK Vannak",
    full: "$50.00",
    member: "$45.00",
  },
  {
    category: "BUS",
    code: "BUS2701-101",
    title: "Business Management Essentials",
    date: "Sat 6 – Sun 7 Mar 2027",
    trainer: "Trainer to be confirmed",
    full: "$80.00",
    member: "$72.00",
  },
] as const;

// Static class names so Tailwind can see them.
export const chipClass: Record<Category, string> = {
  AI: "bg-cat-ai-soft text-cat-ai",
  LAW: "bg-cat-law-soft text-cat-law",
  TAX: "bg-cat-tax-soft text-cat-tax",
  HR: "bg-cat-hr-soft text-cat-hr",
  IT: "bg-cat-it-soft text-cat-it",
  BUS: "bg-cat-bus-soft text-cat-bus",
};
