import type {
  CourseRules,
  DraftStep,
  StudioCourse,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";
import { catalog, type CatalogCourse } from "@/features/learning/data";

import { questionsOf } from "./quiz-questions";
import { TRIES_PER_DAY } from "./quizzes";

// What the course studio has on top of the catalog, as in the LMS design.
export type StoredStep = DraftStep & { /** When the video was added. */ addedAt?: string };
export type StoredCourse = Pick<StudioCourse, "code" | "state" | "submitted" | "sentBack"> & {
  version: number;
  modules: { id: string; title: string; steps: StoredStep[] }[];
  quizzes: StudioCourseDetail["quizzes"];
  rules: CourseRules;
};

export const numbers: Record<string, { learners: number; finished: number }> = {
  "AI2601-201": { learners: 64, finished: 17 },
  "LAW2601-201": { learners: 41, finished: 12 },
  "TAX2601-101": { learners: 22, finished: 5 },
  "HR2601-201": { learners: 58, finished: 21 },
  "IT2601-201": { learners: 96, finished: 61 },
  "BUS2601-201": { learners: 37, finished: 9 },
};

function seedStep(course: CatalogCourse, step: CatalogCourse["syllabus"][number]["steps"][number]) {
  const lesson = step.kind === "lesson";
  const ai = course.code === "AI2601-201";
  return {
    id: step.id,
    kind: step.kind,
    title: step.title,
    durationSeconds: step.durationSeconds,
    final: step.id === course.syllabus.at(-1)!.steps.at(-1)!.id,
    video: lesson
      ? ai && step.id === "reviewing-before-you-send"
        ? { status: "processing" as const, percent: 64 }
        : { status: "ready" as const, percent: 100 }
      : null,
    // The catalog promises English captions.
    missingCaptions: ai && step.id === "building-the-slides" ? [...course.captions] : [],
  };
}

export const seedStudio: StoredCourse[] = catalog.map((course) => ({
  code: course.code,
  state:
    course.code === "AI2601-201" ? "editing" : course.code === "TAX2601-101" ? "in_review" : "live",
  submitted:
    course.code === "TAX2601-101"
      ? {
          at: "2026-12-24T09:00:00+07:00",
          by: course.trainer.name,
          note: "Module 2 has a new lesson video and one rewritten quiz question.",
        }
      : null,
  sentBack: null,
  version: 1,
  modules: course.syllabus.map((m, i) => ({
    id: `mod-${i + 1}`,
    title: m.title,
    steps: m.steps.map((s) => seedStep(course, s)),
  })),
  quizzes: Object.fromEntries(
    course.syllabus
      .flatMap((m) => m.steps)
      .filter((s) => s.kind === "quiz")
      .map((s) => [s.id, questionsOf(s)]),
  ),
  rules: {
    watchedPercent: 90,
    passPercent: 80,
    triesPerDay: TRIES_PER_DAY,
    approveCertificates: true,
  },
}));
