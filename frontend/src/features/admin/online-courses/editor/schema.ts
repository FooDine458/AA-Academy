import { z } from "zod";

// The same rules as the server (PUT draft). The messages are keys of Admin.courseEditor.errors.
const text = (max: number, key: "title" | "text" | "option") =>
  z.string().trim().min(1, `${key}Required`).max(max, `${key}TooLong`);

const question = z
  .object({
    kind: z.enum(["single", "multiple"]),
    text: text(500, "text"),
    options: z
      .array(z.object({ id: z.string(), text: text(200, "option") }))
      .min(2, "optionsCount")
      .max(6, "optionsCount"),
    right: z.array(z.string()),
  })
  .superRefine(({ kind, right }, ctx) => {
    const many = kind === "single" && right.length > 1;
    const message = right.length === 0 ? "rightRequired" : many ? "rightOne" : "";
    if (message) ctx.addIssue({ code: "custom", path: ["right"], message });
  });

type TextError = `${"title" | "text" | "option"}${"Required" | "TooLong"}`;
export type FieldError =
  TextError | "optionsCount" | "rightRequired" | "rightOne" | "videoType" | "videoSize";

export const draftSchema = z.object({
  modules: z.array(
    z.object({
      title: text(120, "title"),
      steps: z.array(z.object({ title: text(120, "title") })),
    }),
  ),
  quizzes: z.record(z.string(), z.array(question)),
});

export const MAX_VIDEO_BYTES = 4 * 1024 ** 3;

export const videoType = (file: File) =>
  /\.mov$/i.test(file.name) || file.type === "video/quicktime" ? "video/quicktime" : "video/mp4";

export const videoSchema = z.object({
  file: z
    .custom<File>((f) => f instanceof File, "videoType")
    .refine(
      (f) => ["video/mp4", "video/quicktime"].includes(f.type) || /\.(mp4|mov)$/i.test(f.name),
      {
        message: "videoType",
        abort: true,
      },
    )
    .refine((f) => f.size > 0 && f.size <= MAX_VIDEO_BYTES, "videoSize"),
  title: text(120, "title"),
});
