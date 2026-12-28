import { z } from "zod";

/** Contract rule: trimmed, 1 to 300 characters. Used by the form and the mock. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1, "reasonRequired").max(300, "reasonTooLong"),
});
export type ReasonInput = z.infer<typeof reasonSchema>;
