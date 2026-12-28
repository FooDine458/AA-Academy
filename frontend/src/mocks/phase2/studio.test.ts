import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CourseDraft,
  CourseResults,
  StudioCourse,
  StudioCourseDetail,
} from "@/features/admin/online-courses/api";

import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Answer = { course: StudioCourseDetail; code?: string; errors?: Record<string, string> };
const AI = "/admin/online-courses/AI2601-201";
const LAW = "/admin/online-courses/LAW2601-201";
const TAX = "/admin/online-courses/TAX2601-101";

const get = async (path: string) => (await callApi<Answer>("admin", "GET", path)).body.course;
const draftOf = (c: StudioCourseDetail): CourseDraft => ({
  version: c.version,
  modules: c.modules.map((m) => ({ id: m.id, title: m.title, stepIds: m.steps.map((s) => s.id) })),
  quizzes: c.quizzes,
  rules: c.rules,
});
const put = (path: string, draft: CourseDraft, as: "trainer" | "admin" = "trainer") =>
  callApi<Answer>(as, "PUT", `${path}/draft`, draft);
const video = (version: number, over: object = {}) =>
  callApi<Answer & { uploadUrl: string }>("admin", "POST", `${LAW}/videos`, {
    version,
    moduleId: "mod-3",
    title: "Signing online",
    fileName: "a.mp4",
    contentType: "video/mp4",
    size: 1000,
    ...over,
  });
const submit = (path: string, version: number, note = "New video") =>
  callApi<Answer>("admin", "POST", `${path}/submit`, { version, note });

describe("course studio mocks", () => {
  it("keeps roles out and a trainer to their own courses", async () => {
    for (const as of [null, "student", "finance"] as const)
      expect((await callApi(as, "GET", "/admin/online-courses")).status).toBe(as ? 403 : 401);
    const list = async (as: "trainer" | "coordinator") =>
      (await callApi<{ courses: StudioCourse[] }>(as, "GET", "/admin/online-courses")).body.courses;
    expect((await list("trainer")).map((c) => c.code)).toEqual(["AI2601-201"]);
    expect(await list("coordinator")).toHaveLength(6);
    expect((await callApi("trainer", "GET", LAW)).status).toBe(404);
    expect((await callApi("trainer", "GET", `${LAW}/results`)).status).toBe(404);
    const review = await callApi("trainer", "POST", `${TAX}/review`, { decision: "approve" });
    expect(review.status).toBe(403);
  });

  it("saves a draft once per version and locks it while in review", async () => {
    const course = await get(AI);
    const draft = draftOf(course);
    draft.modules.splice(3, 0, { id: "new-1", title: "Extra", stepIds: [] });
    const saved = await put(AI, draft);
    expect(saved.body.course.version).toBe(course.version + 1);
    expect(saved.body.course.modules[3]!.id).toMatch(/^mod-/);
    expect((await put(AI, draft)).body.code).toBe("version_conflict");
    const tax = draftOf(await get(TAX));
    expect((await put(TAX, tax, "admin")).body.code).toBe("in_review");
  });

  it("refuses a decision on a version the reviewer did not read, and a quiz with no questions", async () => {
    const { version } = await get(TAX);
    const review = (body: object) => callApi<Answer>("admin", "POST", `${TAX}/review`, body);
    await review({ version, decision: "send_back", comment: "Fix the title" });
    const saved = (await put(TAX, draftOf(await get(TAX)), "admin")).body.course;
    await submit(TAX, saved.version);
    expect((await review({ version, decision: "approve" })).body.code).toBe("version_conflict");

    const law = draftOf(await get(LAW));
    law.quizzes[Object.keys(law.quizzes)[0]!] = [];
    const empty = (await put(LAW, law, "admin")).body.course;
    expect((await submit(LAW, empty.version)).body.code).toBe("not_ready");
  });

  it("lets only one of two saves at once through", async () => {
    const draft = draftOf(await get(AI));
    const both = await Promise.all([put(AI, draft), put(AI, draft)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("validates questions and steps", async () => {
    const draft = draftOf(await get(AI));
    const [first, second] = draft.quizzes["quiz-decks"]!;
    first!.right = ["o1", "o2"];
    first!.text = " ";
    second!.options = second!.options.slice(0, 1);
    draft.modules[0]!.title = "x".repeat(121);
    draft.modules[0]!.stepIds.pop();
    expect((await put(AI, draft)).body.errors).toMatchObject({
      modules: "stepsInvalid",
      "modules.0.title": "titleTooLong",
      "quizzes.quiz-decks.0.text": "textRequired",
      "quizzes.quiz-decks.0.right": "rightOne",
      "quizzes.quiz-decks.1.options": "optionsCount",
      "quizzes.quiz-decks.1.right": "rightRequired",
    });
    const moved = draftOf(await get(AI));
    moved.modules[3]!.stepIds.reverse();
    expect((await put(AI, moved)).body.errors).toEqual({ modules: "finalNotLast" });
  });

  it("checks the video and waits for it before review", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    expect((await video(1, { contentType: "video/webm" })).body.errors).toEqual({
      file: "videoType",
    });
    for (const size of [0, 4 * 1024 ** 3 + 1])
      expect((await video(1, { size })).body.errors).toEqual({ file: "videoSize" });
    expect((await video(1, { title: "" })).body.errors).toEqual({ title: "titleRequired" });

    const added = await video(1, { size: 4 * 1024 ** 3 });
    expect(added.status).toBe(201);
    const steps = added.body.course.modules[2]!.steps;
    expect(steps.at(-1)!.final).toBe(true);
    expect(steps.at(-2)!.video!.status).toBe("processing");
    expect((await submit(LAW, 2)).body.code).toBe("not_ready");
    vi.setSystemTime(Date.now() + 20_000);
    expect((await submit(LAW, 2)).body.course.state).toBe("in_review");
  });

  it("refuses a review request with nothing to review or a video still processing", async () => {
    expect((await submit(LAW, 1)).body.code).toBe("nothing_to_review");
    expect((await submit(AI, 1)).body.code).toBe("not_ready");
    expect((await submit(AI, 9)).body.code).toBe("version_conflict");
    expect((await submit(AI, 1, " ")).body.errors).toEqual({ note: "noteRequired" });
  });

  it("approves and sends back, with an audit entry", async () => {
    const review = (path: string, body: object) =>
      callApi<Answer>("coordinator", "POST", `${path}/review`, { version: 1, ...body });
    expect((await review(TAX, { decision: "send_back" })).body.errors).toEqual({
      comment: "commentRequired",
    });
    const back = await review(TAX, { decision: "send_back", comment: "Fix the date" });
    expect(back.body.course).toMatchObject({ state: "editing", submitted: null });
    expect(back.body.course.sentBack!.comment).toBe("Fix the date");
    expect((await review(TAX, { decision: "approve" })).body.code).toBe("invalid_status");

    const again = await submit(TAX, back.body.course.version);
    expect(again.body.course.sentBack).toBeNull();
    expect((await review(TAX, { decision: "approve" })).body.course.state).toBe("live");
    expect((await auditStore.read())[0]).toMatchObject({
      action: "online_course.approved",
      objectId: "TAX2601-101",
    });
  });

  it("works out the results from the step numbers", async () => {
    const { body } = await callApi<{ results: CourseResults }>("trainer", "GET", `${AI}/results`);
    expect(body.results).toMatchObject({
      lessonsFinished: 495,
      quizPassPercent: 91,
      biggestDrop: { stepId: "building-the-slides", before: 41, after: 33 },
    });
  });
});
