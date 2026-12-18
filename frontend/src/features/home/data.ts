// Temporary home page data until the Courses API is wired in (T2.10 / T3.8).
// Replace with a featured offering from GET /api/courses.
export const featuredCourse = {
  code: "AI2602-101",
  title: "Double Your Productivity With AI - Cohort 3",
} as const;

// Content placeholders from the prototype; confirm with the Academy (T1.4).
export const heroStats = [
  { key: "courses", value: 1 },
  { key: "tracks", value: 3 },
  { key: "areas", value: 6 },
] as const;
